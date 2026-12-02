package com.shelvesense.backend.upload.storage;

public interface ImageStorage {
    String store(byte[] content, String extension);
}
