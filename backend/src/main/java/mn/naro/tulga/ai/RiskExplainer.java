package mn.naro.tulga.ai;

public interface RiskExplainer {
    /** Text and the source ids it relies on. The confidence returned here is ignored: the validator computes it. */
    Explanation explain(RiskContext ctx);
}
