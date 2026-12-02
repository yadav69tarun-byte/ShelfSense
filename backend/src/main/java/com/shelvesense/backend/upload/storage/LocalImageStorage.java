package com.shelvesense.backend.upload.storage;

import com.shelvesense.backend.upload.config.ImageUploadProperties;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.UUID;

@Component
public class LocalImageStorage implements ImageStorage {
    private final Path directory;
    private final String publicBaseUrl;

    public LocalImageStorage(ImageUploadProperties properties) {
        directory = Path.of(properties.directory()).toAbsolutePath().normalize();
        publicBaseUrl = properties.publicBaseUrl().replaceAll("/+$", "");
        try {
            Files.createDirectories(directory);
        } catch (IOException exception) {
            throw new IllegalStateException("Image storage could not be initialized", exception);
        }
    }

    @Override
    public String store(byte[] content, String extension) {
        if (!extension.equals(".jpg") && !extension.equals(".png")) {
            throw new IllegalArgumentException("Unsupported image extension");
        }
        String filename = UUID.randomUUID() + extension;
        Path destination = directory.resolve(filename).normalize();
        if (!destination.getParent().equals(directory)) {
            throw new IllegalStateException("Generated image path is invalid");
        }
        try {
            Files.write(destination, content, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
        } catch (IOException exception) {
            throw new IllegalStateException("Image could not be stored", exception);
        }
        return publicBaseUrl + "/" + filename;
    }
}
