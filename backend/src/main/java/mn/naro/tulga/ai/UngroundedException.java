package mn.naro.tulga.ai;

import mn.naro.tulga.policy.PolicyException;

public class UngroundedException extends PolicyException {
    public UngroundedException() { super(422, "EXPLANATION_UNGROUNDED"); }
}
