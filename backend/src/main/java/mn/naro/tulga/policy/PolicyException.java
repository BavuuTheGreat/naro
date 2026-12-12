package mn.naro.tulga.policy;

public class PolicyException extends RuntimeException {
    private final int status;
    private final String code;

    public PolicyException(int status, String code) {
        super(code);
        this.status = status;
        this.code = code;
    }

    public int status() { return status; }
    public String code() { return code; }
}
