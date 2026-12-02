package com.shelvesense.backend.upload.service;

import com.shelvesense.backend.common.exception.ApiException;
import com.shelvesense.backend.upload.config.ImageUploadProperties;
import com.shelvesense.backend.upload.dto.ImageUploadResponse;
import com.shelvesense.backend.upload.storage.ImageStorage;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Iterator;
import java.util.Locale;
import java.util.Set;

@Service
public class ImageUploadService {
    private static final long MAX_IMAGE_PIXELS = 20_000_000L;
    private static final Set<String> ALLOWED_MIME_TYPES = Set.of("image/jpeg", "image/png");

    private final ImageUploadProperties properties;
    private final ImageStorage storage;

    public ImageUploadService(ImageUploadProperties properties, ImageStorage storage) {
        this.properties = properties;
        this.storage = storage;
    }

    public ImageUploadResponse upload(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "An image file is required");
        }
        if (file.getSize() > properties.maxFileSize().toBytes()) {
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "Image exceeds the configured size limit");
        }

        String mimeType = normalizedMimeType(file.getContentType());
        String extension = normalizedExtension(file.getOriginalFilename());
        if (!ALLOWED_MIME_TYPES.contains(mimeType)) {
            throw unsupportedImage();
        }

        byte[] content;
        try {
            content = file.getBytes();
        } catch (IOException exception) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Uploaded image could not be processed");
        }
        DetectedImage detected = detectImage(content);
        if (!detected.mimeType().equals(mimeType) || !detected.extensions().contains(extension)) {
            throw unsupportedImage();
        }
        return new ImageUploadResponse(storage.store(content, detected.storageExtension()));
    }

    private DetectedImage detectImage(byte[] content) {
        try (ImageInputStream input = ImageIO.createImageInputStream(new ByteArrayInputStream(content))) {
            if (input == null) {
                throw unsupportedImage();
            }
            Iterator<ImageReader> readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) {
                throw unsupportedImage();
            }
            ImageReader reader = readers.next();
            try {
                reader.setInput(input, true, true);
                String format = reader.getFormatName().toLowerCase(Locale.ROOT);
                DetectedImage detected = switch (format) {
                    case "jpeg", "jpg" -> new DetectedImage("image/jpeg", ".jpg", Set.of(".jpg", ".jpeg"));
                    case "png" -> new DetectedImage("image/png", ".png", Set.of(".png"));
                    default -> throw unsupportedImage();
                };
                int width = reader.getWidth(0);
                int height = reader.getHeight(0);
                if (width <= 0 || height <= 0 || (long) width * height > MAX_IMAGE_PIXELS) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Image dimensions exceed the supported maximum");
                }
                BufferedImage decoded = reader.read(0);
                if (decoded == null) {
                    throw unsupportedImage();
                }
                return detected;
            } finally {
                reader.dispose();
            }
        } catch (IOException exception) {
            throw unsupportedImage();
        }
    }

    private String normalizedMimeType(String contentType) {
        if (contentType == null) {
            return "";
        }
        int parameterStart = contentType.indexOf(';');
        return (parameterStart < 0 ? contentType : contentType.substring(0, parameterStart))
                .strip()
                .toLowerCase(Locale.ROOT);
    }

    private String normalizedExtension(String originalFilename) {
        if (originalFilename == null) {
            return "";
        }
        int extensionStart = originalFilename.lastIndexOf('.');
        if (extensionStart < 0) {
            return "";
        }
        String extension = originalFilename.substring(extensionStart).toLowerCase(Locale.ROOT);
        return Set.of(".jpg", ".jpeg", ".png").contains(extension) ? extension : "";
    }

    private ApiException unsupportedImage() {
        return new ApiException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Only valid JPEG and PNG images are supported");
    }

    private record DetectedImage(String mimeType, String storageExtension, Set<String> extensions) {}
}
