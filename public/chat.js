const form = document.querySelector("[data-chat-form]");
const scroller = document.querySelector("[data-scroll]");
const pending = document.querySelector("[data-pending]");
const errorBox = document.querySelector("[data-error]");
const sendButton = document.querySelector("[data-send]");
const threadInput = document.querySelector('input[name="threadId"]');
const textarea = form ? form.querySelector("textarea") : null;

if (form && textarea && pending && errorBox && sendButton && threadInput) {
  let busy = false;

  textarea.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      form.requestSubmit();
    }
  });

  document.querySelectorAll("[data-prompt]").forEach((button) => {
    button.addEventListener("click", () => {
      textarea.value = button.dataset.prompt || "";
      textarea.focus();
      form.requestSubmit();
    });
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy) return;

    const message = textarea.value.trim();
    if (!message) return;

    busy = true;
    sendButton.disabled = true;
    errorBox.hidden = true;
    clearEmptyState();

    const userArticle = createMessage("user", "You");
    userArticle.body.textContent = message;
    pending.append(userArticle.article);

    const assistant = createMessage("assistant", "Ledger");
    const typing = document.createElement("span");
    typing.className = "typing";
    typing.textContent = "thinking";
    assistant.body.append(typing);
    pending.append(assistant.article);

    textarea.value = "";
    reviseScroll(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          message,
          threadId: threadInput.value || null,
        }),
      });

      if (!response.ok || !response.body) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.error || `Request failed (${response.status})`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let answer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.trim()) continue;
          let event;
          try {
            event = JSON.parse(line);
          } catch {
            continue;
          }

          if (event.type === "thread") {
            threadInput.value = event.thread.id;
            document.title = `${event.thread.title} — Ledger`;
            if (!window.location.pathname.startsWith(`/app/${event.thread.id}`)) {
              history.replaceState({}, "", `/app/${event.thread.id}`);
            }
            continue;
          }

          if (event.type === "status") {
            typing.textContent = event.status;
            continue;
          }

          if (event.type === "tool") {
            typing.textContent = `${event.tool} · ${event.detail}`;
            continue;
          }

          if (event.type === "text") {
            if (typing.isConnected) typing.remove();
            answer += event.text;
            assistant.body.textContent = answer;
            reviseScroll(false);
            continue;
          }

          if (event.type === "chart" && event.svg) {
            if (typing.isConnected) typing.remove();
            const figure = document.createElement("figure");
            figure.className = "chart-card";
            const caption = document.createElement("figcaption");
            caption.textContent = event.chart.title;
            const holder = document.createElement("div");
            holder.innerHTML = event.svg;
            figure.append(caption, holder);
            assistant.article.append(figure);
            reviseScroll(false);
            continue;
          }

          if (event.type === "error") {
            throw new Error(event.message);
          }
        }
      }
    } catch (error) {
      if (typing.isConnected) typing.remove();
      errorBox.hidden = false;
      errorBox.textContent = error instanceof Error ? error.message : "Something went wrong";
      assistant.article.remove();
    } finally {
      busy = false;
      sendButton.disabled = false;
      textarea.focus();
      reviseScroll(true);
    }
  });

  function createMessage(role, label) {
    const article = document.createElement("article");
    article.className = `message message-${role}`;

    const meta = document.createElement("div");
    meta.className = "message-meta";
    const roleLabel = document.createElement("span");
    roleLabel.className = "message-role";
    roleLabel.textContent = label;
    const time = document.createElement("time");
    time.textContent = new Date().toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
    });
    meta.append(roleLabel, time);

    const body = document.createElement("div");
    body.className = "message-body";

    article.append(meta, body);
    return { article, body };
  }

  function clearEmptyState() {
    const empty = document.querySelector(".empty-thread");
    if (empty) empty.remove();
    const head = document.querySelector(".conversation-head");
    if (head) head.remove();
  }

  function reviseScroll(force) {
    if (!scroller) return;
    const distance = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
    if (force || distance < 160) {
      scroller.scrollTop = scroller.scrollHeight;
    }
  }

  if (scroller) scroller.scrollTop = scroller.scrollHeight;
}
