package com.capstone.backend.controller;

import com.capstone.backend.dto.ExtractedTask;
import com.capstone.backend.dto.TranscriptRequest;
import com.capstone.backend.dto.TranscriptResponse;
import com.capstone.backend.model.Task;
import com.capstone.backend.repository.TaskRepository;
import com.capstone.backend.service.LlmAdapter;
import com.capstone.backend.service.BlockchainService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping
@CrossOrigin(origins = "*")
@RequiredArgsConstructor
public class TaskController {

    private final TaskRepository taskRepository;
    private final LlmAdapter llmAdapter;
    private final BlockchainService blockchainService;

    @PostMapping("/transcript")
    public ResponseEntity<TranscriptResponse> processTranscript(
            @RequestBody TranscriptRequest request,
            @RequestAttribute("username") String username) {
        String transcript = request.getTranscript();
        
        // 1. Generate summary using LLM Adapter
        String summary = llmAdapter.generateSummary(transcript);
        
        // 2. Extract tasks using LLM Adapter
        List<ExtractedTask> extractedTasks = llmAdapter.extractTasks(transcript);
        
        // 3. Convert ExtractedTask to Task model, save to MongoDB, and sync to Blockchain
        List<Task> savedTasks = new ArrayList<>();
        for (ExtractedTask extracted : extractedTasks) {
            Task task = Task.builder()
                    .task(extracted.getTask())
                    .taskOwner(extracted.getTaskOwner())
                    .taskDeadline(extracted.getTaskDeadline())
                    .allocatedBy(extracted.getAllocatedBy())
                    .deadline(extracted.getDeadline())
                    .createdAt(LocalDateTime.now())
                    .status("PENDING")
                    .statusHistory(new ArrayList<>())
                    .build();
            
            task.getStatusHistory().add(com.capstone.backend.model.StatusChange.builder()
                    .status("PENDING")
                    .changedBy(username)
                    .changedAt(LocalDateTime.now())
                    .build());

            Task saved = taskRepository.save(task);
            savedTasks.add(saved);
            
            // Auto-sync to Blockchain network
            blockchainService.syncTaskToBlockchain(saved);
        }
        
        // 4. Return response
        TranscriptResponse response = TranscriptResponse.builder()
                .summary(summary)
                .tasks(savedTasks)
                .build();
                
        return ResponseEntity.ok(response);
    }

    @GetMapping("/tasks")
    public ResponseEntity<List<Task>> getAllTasks() {
        List<Task> blockchainTasks = blockchainService.getTasksFromBlockchain();
        List<Task> activeTasks = new ArrayList<>();
        for (Task task : blockchainTasks) {
            if (task.getId() != null && taskRepository.existsById(task.getId())) {
                activeTasks.add(task);
            }
        }
        return ResponseEntity.ok(activeTasks);
    }

    @PatchMapping("/tasks/{id}/status")
    public ResponseEntity<Task> updateTaskStatus(
            @PathVariable String id,
            @RequestBody Map<String, String> body,
            @RequestAttribute("username") String username) {
        String newStatus = body.get("status");
        if (newStatus == null || newStatus.trim().isEmpty()) {
            return ResponseEntity.badRequest().build();
        }
        return taskRepository.findById(id)
                .map(task -> {
                    task.setStatus(newStatus);
                    if (task.getStatusHistory() == null) {
                        task.setStatusHistory(new ArrayList<>());
                    }
                    task.getStatusHistory().add(com.capstone.backend.model.StatusChange.builder()
                            .status(newStatus)
                            .changedBy(username)
                            .changedAt(LocalDateTime.now())
                            .build());
                    Task updated = taskRepository.save(task);
                    
                    // Sync updated status to blockchain
                    blockchainService.syncTaskToBlockchain(updated);
                    
                    return ResponseEntity.ok(updated);
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/tasks/{id}")
    public ResponseEntity<?> deleteTask(@PathVariable String id, @RequestAttribute("role") String role) {
        if (!"ADMIN".equals(role) && !"MANAGER".equals(role)) {
            return ResponseEntity.status(org.springframework.http.HttpStatus.FORBIDDEN)
                    .body("Only MANAGER and ADMIN roles can delete tasks");
        }
        if (taskRepository.existsById(id)) {
            taskRepository.deleteById(id);
            return ResponseEntity.noContent().build();
        }
        return ResponseEntity.notFound().build();
    }

    @PostMapping("/blockchain/sync-all")
    public ResponseEntity<?> syncAllTasksToBlockchain(@RequestAttribute("role") String role) {
        if (!"ADMIN".equals(role) && !"MANAGER".equals(role)) {
            return ResponseEntity.status(org.springframework.http.HttpStatus.FORBIDDEN)
                    .body("Only MANAGER and ADMIN roles can sync all tasks");
        }
        List<Task> tasks = taskRepository.findAll();
        int successCount = 0;
        for (Task task : tasks) {
            if (blockchainService.syncTaskToBlockchain(task)) {
                successCount++;
            }
        }
        Map<String, Object> result = new HashMap<>();
        result.put("total", tasks.size());
        result.put("synced", successCount);
        result.put("status", "completed");
        return ResponseEntity.ok(result);
    }

    @PostMapping("/blockchain/sync/{id}")
    public ResponseEntity<?> syncSingleTaskToBlockchain(
            @PathVariable String id,
            @RequestAttribute("role") String role) {
        if (!"ADMIN".equals(role) && !"MANAGER".equals(role)) {
            return ResponseEntity.status(org.springframework.http.HttpStatus.FORBIDDEN)
                    .body("Only MANAGER and ADMIN roles can sync tasks");
        }
        return taskRepository.findById(id)
                .map(task -> {
                    boolean success = blockchainService.syncTaskToBlockchain(task);
                    Map<String, Object> result = new HashMap<>();
                    result.put("id", id);
                    result.put("synced", success);
                    return ResponseEntity.ok(result);
                })
                .orElse(ResponseEntity.notFound().build());
    }
}
