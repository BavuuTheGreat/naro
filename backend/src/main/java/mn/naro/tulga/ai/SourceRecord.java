package mn.naro.tulga.ai;

import java.time.Instant;

/** Only the id ("Type:pk") and the record's own time (null when its type has none); never any other field. */
public record SourceRecord(String id, Instant at) {}
