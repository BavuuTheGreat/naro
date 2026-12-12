package mn.naro.tulga.portal;

import jakarta.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import mn.naro.tulga.audit.AuditEntry;
import mn.naro.tulga.audit.AuditLog;
import mn.naro.tulga.policy.PolicyException;
import mn.naro.tulga.policy.PolicyGate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Data-subject portal: a worker sees who accessed their records. */
@RestController
@RequestMapping("/v1/me")
class PortalController {
    private final PolicyGate gate;
    private final AuditLog audit;
    private final JdbcClient db;

    PortalController(PolicyGate gate, AuditLog audit, JdbcClient db) {
        this.gate = gate;
        this.audit = audit;
        this.db = db;
    }

    @GetMapping("/access-history")
    Map<String, Object> history(HttpServletRequest req, @RequestParam(required = false) Integer pageSize,
                                @RequestParam(required = false) String pageToken) {
        var ctx = gate.identify(req);
        String worker = ctx.workerId().orElse(null);
        if (!ctx.roles().contains("worker") || worker == null) throw new PolicyException(403, "FORBIDDEN");
        int size = pageSize == null ? 50 : Math.max(1, Math.min(200, pageSize));
        long before = Long.MAX_VALUE;
        if (pageToken != null) {
            try {
                before = Long.parseLong(new String(Base64.getUrlDecoder().decode(pageToken), StandardCharsets.UTF_8));
            } catch (IllegalArgumentException e) {
                throw new PolicyException(400, "BAD_REQUEST");
            }
        }
        audit.append(new AuditEntry(ctx.userId(), "me.history", null, null, null, 0, null, false, null), List.of(worker));
        // shortcut: no subject key means never audited, so empty history
        String subject = audit.pseudonymIfKnown(worker).orElse(null);
        if (subject == null) return emptyPage();
        var rows = db.sql("""
                select l.seq, l.at, l.action, l.purpose, l.case_id, l.object_type, l.user_id,
                       coalesce(u.display_name, l.user_id) as name, u.roles
                from audit_log l join audit_subjects s on s.seq = l.seq
                left join users u on u.user_id = l.user_id
                where s.subject = ? and l.action <> 'me.history' and l.seq < ?
                order by l.seq desc limit ?""")
                .param(subject).param(before).param(size + 1).query().listOfRows();
        boolean more = rows.size() > size;
        var data = new ArrayList<Map<String, Object>>();
        for (var r : rows.subList(0, Math.min(size, rows.size()))) {
            var m = new LinkedHashMap<String, Object>();
            m.put("at", r.get("at").toString());
            m.put("accessorName", r.get("name"));
            m.put("accessorRoles", r.get("roles") == null ? List.of() : List.of(array(r.get("roles"))));
            m.put("action", r.get("action"));
            m.put("purpose", r.get("purpose"));
            m.put("caseId", r.get("case_id"));
            m.put("objectType", r.get("object_type"));
            data.add(m);
        }
        var out = new LinkedHashMap<String, Object>();
        out.put("data", data);
        String next = more ? Base64.getUrlEncoder().withoutPadding().encodeToString(
                String.valueOf(rows.get(size - 1).get("seq")).getBytes(StandardCharsets.UTF_8)) : null;
        out.put("nextPageToken", next);
        return out;
    }

    private static Map<String, Object> emptyPage() {
        var m = new LinkedHashMap<String, Object>();
        m.put("data", List.of());
        m.put("nextPageToken", null);
        return m;
    }

    private static Object[] array(Object sqlArray) {
        try {
            return (Object[]) ((java.sql.Array) sqlArray).getArray();
        } catch (java.sql.SQLException e) {
            throw new IllegalStateException(e);
        }
    }
}
