package mn.naro.tulga.ai;

/** Stored in the double column as HIGH=0.9, MEDIUM=0.6, LOW=0.3. */
public enum Confidence {
    HIGH(0.9), MEDIUM(0.6), LOW(0.3);

    final double stored;

    Confidence(double stored) { this.stored = stored; }

    static Confidence of(double stored) { return stored >= 0.9 ? HIGH : stored >= 0.6 ? MEDIUM : LOW; }
}
