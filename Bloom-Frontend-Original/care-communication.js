// Upload prescriptions and exchange care notes/files with connected accounts.
(() => {
  const maxBytes = 5 * 1024 * 1024;
  const allowedTypes = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
  const safeText = (tag, className, value) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    el.textContent = value || "";
    return el;
  };

  function displayMessage(list, item, patientView) {
    const article = document.createElement("article");
    article.className = "care-entry";
    const role = item.kind === "prescription" ? "Prescription" : ({patient:"Patient",family:"Family member",doctor:"Doctor"}[item.senderRole] || "Message");
    const date = item.createdAt ? new Date(item.createdAt).toLocaleString() : "";
    article.append(safeText("strong", "care-entry-heading", (patientView ? role + " · " : "To patient · ") + date));
    if (item.text) article.append(safeText("p", "care-entry-text", item.text));
    if (item.fileName) {
      const url = "/api/care-messages/" + encodeURIComponent(item.id) + "/file";
      const link = document.createElement("a");
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener";
      if (item.contentType && item.contentType.startsWith("image/")) {
        link.setAttribute("aria-label", "Open image: " + item.fileName);
        const image = document.createElement("img");
        image.src = url;
        image.alt = item.fileName;
        image.loading = "lazy";
        image.className = "care-entry-image";
        link.append(image);
      } else {
        link.textContent = "Open attachment: " + item.fileName;
      }
      article.append(link);
    }
    if (!patientView && item.kind === "message") {
      const actions = document.createElement("div");
      actions.className = "care-message-actions";
      const status = safeText("p", "care-action-status", "");
      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.className = "care-edit-button";
      editButton.textContent = "Edit message";
      editButton.addEventListener("click", () => {
        if (actions.querySelector("form")) return;
        const form = document.createElement("form");
        form.className = "care-edit-form";
        const field = document.createElement("textarea");
        field.maxLength = 1000;
        field.value = item.text || "";
        field.setAttribute("aria-label", "Edit your message");
        const save = document.createElement("button");
        save.type = "submit";
        save.textContent = "Save changes";
        const cancel = document.createElement("button");
        cancel.type = "button";
        cancel.textContent = "Cancel";
        cancel.addEventListener("click", () => form.remove());
        form.append(field, save, cancel);
        form.addEventListener("submit", async event => {
          event.preventDefault();
          save.disabled = true;
          status.textContent = "Saving…";
          try {
            const response = await fetch("/api/care-messages/sent/" + encodeURIComponent(item.id), {
              method: "PATCH", credentials: "same-origin",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ text: field.value })
            });
            const result = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(result.error || "Message could not be updated.");
            await window.loadCareMessages();
          } catch (error) {
            save.disabled = false;
            status.textContent = error.message;
          }
        });
        actions.insertBefore(form, status);
      });
      actions.append(editButton);
      if (item.fileName) {
        const removeFile = document.createElement("button");
        removeFile.type = "button";
        removeFile.className = "care-delete-button";
        removeFile.textContent = "Remove photo/file";
        removeFile.addEventListener("click", async () => {
          if (!window.confirm("Remove the photo/file? If this message has no text, the whole message will be removed.")) return;
          removeFile.disabled = true;
          status.textContent = "Removing file…";
          try {
            const response = await fetch("/api/care-messages/sent/" + encodeURIComponent(item.id), {
              method: "PATCH", credentials: "same-origin",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ removeAttachment: true })
            });
            const result = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(result.error || "File could not be removed.");
            await window.loadCareMessages();
          } catch (error) {
            removeFile.disabled = false;
            status.textContent = error.message;
          }
        });
        actions.append(removeFile);
      }
      const deleteMessage = document.createElement("button");
      deleteMessage.type = "button";
      deleteMessage.className = "care-delete-button";
      deleteMessage.textContent = "Delete message";
      deleteMessage.addEventListener("click", async () => {
        if (!window.confirm("Delete this message for you and the patient? This cannot be undone.")) return;
        deleteMessage.disabled = true;
        status.textContent = "Deleting message…";
        try {
          const response = await fetch("/api/care-messages/" + encodeURIComponent(item.id), {
            method: "DELETE", credentials: "same-origin"
          });
          const result = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(result.error || "Message could not be deleted.");
          await window.loadCareMessages();
        } catch (error) {
          deleteMessage.disabled = false;
          status.textContent = error.message;
        }
      });
      actions.append(deleteMessage);
      actions.append(status);
      article.append(actions);
    }
    if (patientView && (item.kind === "prescription" || item.kind === "message")) {
      const removeButton = document.createElement("button");
      removeButton.type = "button";
      removeButton.className = "care-delete-button";
      removeButton.textContent = item.kind === "prescription" ? "Remove prescription" : "Delete message";
      removeButton.addEventListener("click", async () => {
        const prompt = item.kind === "prescription"
          ? "Remove this prescription and its uploaded file? This cannot be undone."
          : "Delete this message and its attachment? This cannot be undone.";
        if (!window.confirm(prompt)) return;
        removeButton.disabled = true;
        try {
          const response = await fetch("/api/care-messages/" + encodeURIComponent(item.id), {
            method: "DELETE", credentials: "same-origin"
          });
          const result = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(result.error || "This item could not be removed.");
          await window.loadCareMessages();
        } catch (error) {
          removeButton.disabled = false;
          window.alert(error.message);
        }
      });
      article.append(removeButton);
    }
    list.append(article);
  }

  window.loadCareMessages = async function () {
    const lists = [...document.querySelectorAll("[data-care-list]")];
    if (!lists.length) return;
    let entries;
    try {
      const patientId = typeof window.getCarePatientId === "function" ? window.getCarePatientId() : "";
      const query = patientId ? "?patientId=" + encodeURIComponent(patientId) : "";
      const response = await fetch("/api/care-messages" + query, { credentials: "same-origin" });
      const result = await response.json().catch(() => []);
      if (!response.ok) throw new Error(result.error || "Messages could not be loaded.");
      entries = Array.isArray(result) ? result : [];
    } catch (error) {
      lists.forEach(list => {
        list.replaceChildren(safeText("p", "care-empty", error.message));
      });
      return;
    }

    lists.forEach(list => {
      list.replaceChildren();
      const category = list.dataset.careList;
      const patientView = category !== "sent";
      let selected = entries;
      if (category === "prescriptions") selected = entries.filter(item => item.kind === "prescription");
      if (category === "family") selected = entries.filter(item => item.kind === "message" && item.senderRole === "family");
      if (category === "doctor") selected = entries.filter(item => item.kind === "message" && item.senderRole === "doctor");
      if (category === "sent") selected = entries.filter(item => item.kind === "message");

      if (!selected.length) {
        const emptyText = {
          prescriptions: "No prescriptions uploaded yet.",
          family: "No messages from family yet.",
          doctor: "No messages from doctor yet.",
          sent: "Nothing sent yet.",
          inbox: "No prescriptions or messages yet."
        }[category] || "Nothing to show yet.";
        list.append(safeText("p", "care-empty", emptyText));
        return;
      }
      selected.forEach(item => displayMessage(list, item, patientView));
    });
  };

  document.querySelectorAll("[data-care-form]").forEach(form => {
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const status = form.querySelector("[data-care-status]");
      const submit = form.querySelector("button[type=submit]");
      const fileInput = form.querySelector("input[type=file]");
      const file = fileInput && fileInput.files[0];
      const textInput = form.querySelector("textarea");
      const text = textInput ? textInput.value.trim() : "";
      if (file && (!allowedTypes.has(file.type) || file.size > maxBytes)) {
        status.textContent = "Choose a PDF, JPG, PNG, or WebP file up to 5 MB.";
        return;
      }
      if (!file && !text) {
        status.textContent = form.dataset.kind === "prescription" ? "Choose a prescription file first." : "Write a message or attach a file first.";
        return;
      }
      submit.disabled = true;
      status.textContent = "Sending…";
      try {
        let attachment;
        if (file) {
          const dataUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(new Error("The file could not be read."));
            reader.readAsDataURL(file);
          });
          attachment = { fileName: file.name, contentType: file.type, data: String(dataUrl).split(",")[1] };
        }
        const patientId = typeof window.getCarePatientId === "function" ? window.getCarePatientId() : "";
        const response = await fetch("/api/care-messages", {
          method: "POST", credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: form.dataset.kind, text, attachment, ...(patientId ? { patientId } : {}) })
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "Could not send.");
        form.reset();
        status.textContent = form.dataset.kind === "prescription" ? "Prescription uploaded." : "Sent to the patient.";
        await window.loadCareMessages();
      } catch (error) {
        status.textContent = error.message;
      } finally {
        submit.disabled = false;
      }
    });
  });
})();
