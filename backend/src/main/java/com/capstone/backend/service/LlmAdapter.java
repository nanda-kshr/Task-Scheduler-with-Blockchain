package com.capstone.backend.service;

import com.capstone.backend.dto.ExtractedTask;
import java.util.List;

public interface LlmAdapter {
    String generateSummary(String transcript);
    List<ExtractedTask> extractTasks(String transcript);
}
