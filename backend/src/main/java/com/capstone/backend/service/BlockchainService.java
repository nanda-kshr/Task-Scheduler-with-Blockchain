package com.capstone.backend.service;

import com.capstone.backend.model.Task;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class BlockchainService {

    private final RestTemplate restTemplate = new RestTemplate();
    private static final String BLOCKCHAIN_URL = "http://localhost:8000/blockchain";

    public boolean syncTaskToBlockchain(Task task) {
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);

            // Construct payload: {"data": { ...task details... }}
            Map<String, Object> taskData = new HashMap<>();
            taskData.put("id", task.getId());
            taskData.put("task", task.getTask());
            taskData.put("taskOwner", task.getTaskOwner());
            taskData.put("taskDeadline", task.getTaskDeadline());
            taskData.put("allocatedBy", task.getAllocatedBy());
            taskData.put("deadline", task.getDeadline());
            taskData.put("status", task.getStatus() != null ? task.getStatus() : "PENDING");
            taskData.put("statusHistory", task.getStatusHistory());
            taskData.put("createdAt", task.getCreatedAt() != null ? task.getCreatedAt().toString() : "");

            Map<String, Object> payload = new HashMap<>();
            payload.put("data", taskData);

            HttpEntity<Map<String, Object>> request = new HttpEntity<>(payload, headers);
            
            // Post data to FastAPI blockchain
            restTemplate.postForObject(BLOCKCHAIN_URL, request, Map.class);
            return true;
        } catch (Exception e) {
            System.err.println("Failed to sync task to blockchain: " + e.getMessage());
            return false;
        }
    }

    @SuppressWarnings("unchecked")
    public List<Task> getTasksFromBlockchain() {
        try {
            // Fetch chain list from FastAPI endpoint
            List<Map<String, Object>> chain = restTemplate.getForObject(BLOCKCHAIN_URL + "/chain", List.class);
            List<Task> tasks = new ArrayList<>();
            if (chain != null) {
                for (Map<String, Object> block : chain) {
                    Map<String, Object> data = (Map<String, Object>) block.get("data");
                    if (data != null && data.containsKey("task")) {
                        // Reconstruct Task model from Blockchain Block payload
                        Task task = Task.builder()
                                .id((String) data.get("id"))
                                .task((String) data.get("task"))
                                .taskOwner((String) data.get("taskOwner"))
                                .taskDeadline((String) data.get("taskDeadline"))
                                .allocatedBy((String) data.get("allocatedBy"))
                                .deadline((String) data.get("deadline"))
                                .status(data.get("status") != null ? (String) data.get("status") : "PENDING")
                                .build();
                        
                        // Parse statusHistory
                        List<com.capstone.backend.model.StatusChange> statusHistoryList = new ArrayList<>();
                        if (data.containsKey("statusHistory") && data.get("statusHistory") instanceof List) {
                            List<?> rawHistory = (List<?>) data.get("statusHistory");
                            for (Object histItem : rawHistory) {
                                if (histItem instanceof Map) {
                                    Map<?, ?> map = (Map<?, ?>) histItem;
                                    com.capstone.backend.model.StatusChange change = new com.capstone.backend.model.StatusChange();
                                    change.setStatus((String) map.get("status"));
                                    change.setChangedBy((String) map.get("changedBy"));
                                    if (map.get("changedAt") != null) {
                                        try {
                                            change.setChangedAt(LocalDateTime.parse(map.get("changedAt").toString()));
                                        } catch (Exception ex) {
                                            change.setChangedAt(LocalDateTime.now());
                                        }
                                    }
                                    statusHistoryList.add(change);
                                }
                            }
                        }
                        task.setStatusHistory(statusHistoryList);
                        
                        if (data.containsKey("createdAt") && data.get("createdAt") != null) {
                            try {
                                task.setCreatedAt(LocalDateTime.parse((String) data.get("createdAt")));
                            } catch (Exception e) {
                                task.setCreatedAt(LocalDateTime.now());
                            }
                        }
                        tasks.add(task);
                    }
                }
            }
            return tasks;
        } catch (Exception e) {
            System.err.println("Failed to retrieve tasks from blockchain: " + e.getMessage());
            return new ArrayList<>();
        }
    }
}
