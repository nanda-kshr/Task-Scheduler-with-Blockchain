package com.capstone.backend.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Document(collection = "tasks")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Task {
    @Id
    private String id;
    
    private String task;
    private String taskOwner;
    private String taskDeadline;
    private String allocatedBy;
    private String deadline;
    
    private LocalDateTime createdAt;
    
    @Builder.Default
    private String status = "PENDING";
    
    @Builder.Default
    private List<StatusChange> statusHistory = new ArrayList<>();
}
