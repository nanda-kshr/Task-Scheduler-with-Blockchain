package com.capstone.backend.service;

import com.capstone.backend.dto.ExtractedTask;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class GeminiLlmAdapter implements LlmAdapter {

    @Value("${GEMINI_KEY:}")
    private String geminiKey;

    private final RestTemplate restTemplate = new RestTemplate();
    private final ObjectMapper objectMapper = new ObjectMapper();

    private static final String GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=";

    // Helper class to store parsed results internally
    private static class ParseResult {
        String summary;
        List<ExtractedTask> tasks = new ArrayList<>();
    }

    private ParseResult callGemini(String transcript) {
        ParseResult result = new ParseResult();
        if (geminiKey == null || geminiKey.trim().isEmpty()) {
            System.err.println("GEMINI_KEY is not configured! Falling back to mock data.");
            return getFallbackResult(transcript);
        }

        try {
            String prompt = "You are an expert meeting assistant. Analyze the following meeting transcript. " +
                    "Generate a concise summary of the meeting and extract all action items/tasks. " +
                    "Each task must have:\n" +
                    "- task: Description of the task\n" +
                    "- taskOwner: Name of the person responsible for the task (use \"Unassigned\" if not mentioned)\n" +
                    "- taskDeadline: Specific deadline for this task (use \"TBD\" if not mentioned)\n" +
                    "- allocatedBy: Person who assigned/allocated the task (use \"Unassigned\" if not mentioned)\n" +
                    "- deadline: Overall meeting/project deadline (use \"TBD\" if not mentioned)\n\n" +
                    "Return the result strictly as a JSON object with this structure:\n" +
                    "{\n" +
                    "  \"summary\": \"Concise summary of the meeting content\",\n" +
                    "  \"tasks\": [\n" +
                    "    {\n" +
                    "      \"task\": \"Task description\",\n" +
                    "      \"taskOwner\": \"Owner name\",\n" +
                    "      \"taskDeadline\": \"Task deadline\",\n" +
                    "      \"allocatedBy\": \"Allocator name\",\n" +
                    "      \"deadline\": \"Overall deadline\"\n" +
                    "    }\n" +
                    "  ]\n" +
                    "}\n\n" +
                    "Transcript:\n" + transcript;

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);

            // Construct Gemini request body
            Map<String, Object> textPart = new HashMap<>();
            textPart.put("text", prompt);

            List<Map<String, Object>> parts = new ArrayList<>();
            parts.add(textPart);

            Map<String, Object> contentMap = new HashMap<>();
            contentMap.put("parts", parts);

            List<Map<String, Object>> contents = new ArrayList<>();
            contents.add(contentMap);

            Map<String, Object> generationConfig = new HashMap<>();
            generationConfig.put("responseMimeType", "application/json");

            Map<String, Object> requestBody = new HashMap<>();
            requestBody.put("contents", contents);
            requestBody.put("generationConfig", generationConfig);

            HttpEntity<Map<String, Object>> entity = new HttpEntity<>(requestBody, headers);

            String url = GEMINI_API_URL + geminiKey;
            String response = restTemplate.postForObject(url, entity, String.class);

            // Parse response
            JsonNode rootNode = objectMapper.readTree(response);
            JsonNode candidates = rootNode.path("candidates");
            if (candidates.isArray() && candidates.size() > 0) {
                JsonNode firstPart = candidates.get(0).path("content").path("parts");
                if (firstPart.isArray() && firstPart.size() > 0) {
                    String jsonText = firstPart.get(0).path("text").asText();
                    
                    // Parse the inner JSON containing summary and tasks
                    JsonNode resultNode = objectMapper.readTree(jsonText);
                    result.summary = resultNode.path("summary").asText("No summary returned by Gemini.");
                    
                    JsonNode tasksNode = resultNode.path("tasks");
                    if (tasksNode.isArray()) {
                        for (JsonNode taskNode : tasksNode) {
                            result.tasks.add(ExtractedTask.builder()
                                    .task(taskNode.path("task").asText("Unknown Task"))
                                    .taskOwner(taskNode.path("taskOwner").asText("Unassigned"))
                                    .taskDeadline(taskNode.path("taskDeadline").asText("TBD"))
                                    .allocatedBy(taskNode.path("allocatedBy").asText("Unassigned"))
                                    .deadline(taskNode.path("deadline").asText("TBD"))
                                    .build());
                        }
                    }
                    return result;
                }
            }
            
            throw new Exception("Unexpected response structure from Gemini API");

        } catch (Exception e) {
            System.err.println("Error calling Gemini API: " + e.getMessage());
            e.printStackTrace();
            return getFallbackResult(transcript);
        }
    }

    private ParseResult getFallbackResult(String transcript) {
        ParseResult fallback = new ParseResult();
        fallback.summary = "Summary (Fallback): The meeting covered project goals and assigned key tasks.";
        fallback.tasks.add(ExtractedTask.builder()
                .task("Configure Gemini API key correctly in .env")
                .taskOwner("Developer")
                .taskDeadline("Urgent")
                .allocatedBy("System")
                .deadline("TBD")
                .build());
        return fallback;
    }

    // ThreadLocal storage to share the parsed result between generateSummary and extractTasks calls
    // since the controller calls them sequentially for the same transcript.
    private final ThreadLocal<Map<String, ParseResult>> cache = ThreadLocal.withInitial(HashMap::new);

    private ParseResult getOrParse(String transcript) {
        String key = String.valueOf(transcript.hashCode());
        Map<String, ParseResult> map = cache.get();
        if (!map.containsKey(key)) {
            map.put(key, callGemini(transcript));
        }
        return map.get(key);
    }

    @Override
    public String generateSummary(String transcript) {
        return getOrParse(transcript).summary;
    }

    @Override
    public List<ExtractedTask> extractTasks(String transcript) {
        List<ExtractedTask> tasks = getOrParse(transcript).tasks;
        // Clean up thread-local cache after extraction is complete
        cache.get().remove(String.valueOf(transcript.hashCode()));
        return tasks;
    }
}
