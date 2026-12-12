package mn.naro.tulga.policy;

import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
class PolicyAdvice {
    @ExceptionHandler(PolicyException.class)
    ResponseEntity<Map<String, String>> handle(PolicyException e) {
        return ResponseEntity.status(e.status()).body(Map.of("error", e.code()));
    }
}
