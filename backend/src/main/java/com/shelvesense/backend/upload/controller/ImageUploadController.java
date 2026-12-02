package com.shelvesense.backend.upload.controller;

import com.shelvesense.backend.common.dto.ApiResponse;
import com.shelvesense.backend.upload.dto.ImageUploadResponse;
import com.shelvesense.backend.upload.service.ImageUploadService;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/uploads")
public class ImageUploadController {
    private final ImageUploadService uploads;

    public ImageUploadController(ImageUploadService uploads) {
        this.uploads = uploads;
    }

    @PostMapping(path = "/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<ImageUploadResponse>> upload(@RequestPart("file") MultipartFile file) {
        return ResponseEntity.ok(ApiResponse.success("Image uploaded successfully", uploads.upload(file)));
    }
}
