package com.shelvesense.backend.upload;

import com.shelvesense.backend.common.exception.ApiException;
import com.shelvesense.backend.upload.config.ImageUploadProperties;
import com.shelvesense.backend.upload.dto.ImageUploadResponse;
import com.shelvesense.backend.upload.service.ImageUploadService;
import com.shelvesense.backend.upload.storage.LocalImageStorage;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.util.unit.DataSize;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ImageUploadServiceTests {
    @TempDir
    Path temporaryDirectory;

    @Test
    void storesDecodedImageWithGeneratedFilenameAndPublicReference() throws Exception {
        ImageUploadService service = service(DataSize.ofMegabytes(1));
        MockMultipartFile image = new MockMultipartFile(
                "file",
                "../../outside.png",
                "image/png",
                pngImage()
        );

        ImageUploadResponse response = service.upload(image);
        String path = URI.create(response.imageUrl()).getPath();
        String filename = path.substring(path.lastIndexOf('/') + 1);

        assertThat(response.imageUrl()).startsWith("https://images.example.test/uploads/");
        assertThat(filename).matches("[0-9a-f-]{36}\\.png");
        assertThat(Files.readAllBytes(temporaryDirectory.resolve(filename))).containsExactly(image.getBytes());
        try (var files = Files.list(temporaryDirectory)) {
            assertThat(files.count()).isEqualTo(1);
        }
    }

    @Test
    void rejectsSpoofedMimeTypesAndInvalidImageContents() {
        ImageUploadService service = service(DataSize.ofMegabytes(1));
        byte[] imageBytes = pngImage();

        assertThatThrownBy(() -> service.upload(new MockMultipartFile(
                "file", "valid.png", "image/jpeg", imageBytes
        ))).isInstanceOf(ApiException.class)
                .extracting(exception -> ((ApiException) exception).getStatus())
                .isEqualTo(org.springframework.http.HttpStatus.UNSUPPORTED_MEDIA_TYPE);
        assertThatThrownBy(() -> service.upload(new MockMultipartFile(
                "file", "fake.png", "image/png", "not an image".getBytes(java.nio.charset.StandardCharsets.UTF_8)
        ))).isInstanceOf(ApiException.class)
                .extracting(exception -> ((ApiException) exception).getStatus())
                .isEqualTo(org.springframework.http.HttpStatus.UNSUPPORTED_MEDIA_TYPE);
        assertThatThrownBy(() -> service.upload(new MockMultipartFile(
                "file", "image.svg", "image/svg+xml", imageBytes
        ))).isInstanceOf(ApiException.class);
    }

    @Test
    void rejectsFilesAboveConfiguredLimit() {
        byte[] content = pngImage();
        ImageUploadService service = service(DataSize.ofBytes(content.length - 1L));

        assertThatThrownBy(() -> service.upload(new MockMultipartFile(
                "file", "image.png", "image/png", content
        ))).isInstanceOf(ApiException.class)
                .extracting(exception -> ((ApiException) exception).getStatus())
                .isEqualTo(org.springframework.http.HttpStatus.PAYLOAD_TOO_LARGE);
    }

    private ImageUploadService service(DataSize maximumSize) {
        ImageUploadProperties properties = new ImageUploadProperties(
                temporaryDirectory.toString(),
                "https://images.example.test/uploads",
                maximumSize
        );
        return new ImageUploadService(properties, new LocalImageStorage(properties));
    }

    private byte[] pngImage() {
        try {
            BufferedImage image = new BufferedImage(4, 4, BufferedImage.TYPE_INT_RGB);
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            ImageIO.write(image, "png", output);
            return output.toByteArray();
        } catch (java.io.IOException exception) {
            throw new IllegalStateException(exception);
        }
    }
}
