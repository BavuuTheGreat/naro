package mn.naro.tulga.policy;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Smallest endpoint that runs the gate; later tasks add the real API. */
@RestController
class PingController {
    private final PolicyGate gate;

    PingController(PolicyGate gate) {
        this.gate = gate;
    }

    @GetMapping("/v1/ping")
    Map<String, String> ping(HttpServletRequest req) {
        var ctx = gate.authorize(req);
        return Map.of("user", ctx.userId(), "purpose", ctx.purpose());
    }
}
