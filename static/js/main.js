document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("downloadForm");
    const btnSubmit = document.getElementById("btnSubmit");
    const btnText = document.getElementById("btnText");
    const btnSpinner = document.getElementById("btnSpinner");
    const statusMessage = document.getElementById("statusMessage");

    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        // 1. Obtener valores de los campos
        const urlInput = document.getElementById("url").value.trim();
        const hacer8dInput = document.getElementById("hacer_8d").checked;

        if (!urlInput) return;

        // 2. Preparar la UI para el estado de carga
        setLoadingState(true);
        hideMessage();

        // Crear FormData para enviar como multipart/form-data
        const formData = new FormData();
        formData.append("url", urlInput);
        formData.append("hacer_8d", hacer8dInput);

        try {
            // Update visual sobre estado largo (especialmente si es 8D)
            const msgProceso = hacer8dInput 
                ? "Descargando y procesando efecto 8D... (esto puede tomar unos segundos)" 
                : "Descargando audio...";
            showMessage(msgProceso, "info");

            // 3. Petición POST a FastAPI
            const response = await fetch("/api/download", {
                method: "POST",
                body: formData
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.detail || "Error al procesar el audio.");
            }

            // 4. Extraer el nombre del archivo desde las cabeceras HTTP (si existe)
            const disposition = response.headers.get('content-disposition');
            let filename = "cancion.mp3";
            if (disposition && disposition.includes('filename=')) {
                filename = disposition
                    .split('filename=')[1]
                    .replace(/["']/g, ''); // Limpiar comillas
            }

            // 5. Convertir la respuesta a BLOB y forzar descarga local en el navegador
            const blob = await response.blob();
            const downloadUrl = window.URL.createObjectURL(blob);
            
            const a = document.createElement("a");
            a.href = downloadUrl;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            
            // Limpieza del objeto en memoria
            a.remove();
            window.URL.revokeObjectURL(downloadUrl);

            showMessage("¡Descarga completada con éxito!", "success");
            form.reset();

        } catch (error) {
            console.error("Error:", error);
            showMessage(error.message || "Ocurrió un error inesperado.", "error");
        } finally {
            setLoadingState(false);
        }
    });

    // Helper: Cambiar estado del botón e indicador
    function setLoadingState(isLoading) {
        btnSubmit.disabled = isLoading;
        if (isLoading) {
            btnText.textContent = "Procesando...";
            btnSpinner.classList.remove("hidden");
        } else {
            btnText.textContent = "Descargar Canción";
            btnSpinner.classList.add("hidden");
        }
    }

    // Helper: Mostrar mensajes de notificación
    function showMessage(text, type) {
        statusMessage.textContent = text;
        statusMessage.className = `status-msg ${type}`;
        statusMessage.classList.remove("hidden");
    }

    function hideMessage() {
        statusMessage.classList.add("hidden");
    }
});