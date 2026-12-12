package mn.naro.tulga.ai;

import java.util.List;

public record Explanation(String text, List<String> citedRecordIds, Confidence confidence) {}
