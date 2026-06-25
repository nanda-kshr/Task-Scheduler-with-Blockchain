package com.capstone.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ExtractedTask {
    private String task;
    private String taskOwner;
    private String taskDeadline;
    private String allocatedBy;
    private String deadline;
}
