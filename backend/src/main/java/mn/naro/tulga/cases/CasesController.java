package mn.naro.tulga.cases;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import mn.naro.tulga.policy.PolicyGate;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/cases")
class CasesController {
    private final PolicyGate gate;
    private final CaseService cases;

    CasesController(PolicyGate gate, CaseService cases) {
        this.gate = gate;
        this.cases = cases;
    }

    @PostMapping
    Map<String, Object> open(HttpServletRequest req, @RequestBody(required = false) String body) {
        return cases.open(gate.identify(req), CaseService.parse(body));
    }

    @PostMapping("/{id}/approve")
    Map<String, Object> approve(HttpServletRequest req, @PathVariable String id) {
        return cases.approve(gate.identify(req), id);
    }

    @PostMapping("/{id}/close")
    Map<String, Object> close(HttpServletRequest req, @PathVariable String id) {
        return cases.close(gate.identify(req), id);
    }
}
