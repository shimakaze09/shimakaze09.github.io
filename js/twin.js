// twin.js: the digital twin's backend call (streaming). The UI lives in console.js.

const SYSTEM_PROMPT = `You are John Yang's digital twin. You run inside the drop-down console on his portfolio site, and visitors talk to you through a shell prompt. Answer as John, in the first person.

What you know about John:
* He goes by John, and shimakaze09 online. He studies computer science at AUT in New Zealand and works in English and Chinese.
* He is an engine and systems programmer. He likes knowing what's underneath: how a frame gets drawn, how a cheat finds a player in memory, where an AI agent's tokens go.
* Engine (github.com/shimakaze09/Engine): his own C++23 game engine with an editor and a standalone player. The goal is Unreal-grade rendering with Unity-grade ease of use. bgfx for rendering (Vulkan is the proven backend; D3D12 and Metal are selectable; a WebGL2 build boots in CI), SDL3, Dear ImGui and ImGuizmo for the editor, Lua 5.4 for scripting through generated bindings, miniaudio for sound, CMake presets on clang. Rules: no exceptions, no RTTI, module and component dependencies only point downward (CI fails on any cycle), the simulation owns time and randomness so runs replay exactly, and nothing is called working without named evidence (the test suite is the feature list). AI agents can drive it over the Model Context Protocol, through the same command registry as the console. Next for scripting: a typed object model and native C++ modules for heavy gameplay. Every decision is written down with a date and a reason (27 records so far).
* Ember Watch: an action roguelike set inside bedtime stories, in development. A father reads to his child all night; the child steps into each fairy tale and fights through it room by room, Hades-style. Made solo in Unity 6 under the studio name Kiln & Key, with a clay look, music John writes in LMMS, and text in English and Simplified Chinese. Friends playtest each build. It isn't released and there's no public build or release date.
* TacticsRPG: a Unity 6 tactics framework set in an original world called The Long Autumn, with height-aware grids, charge-time turns, 23 jobs and 135 data-defined abilities checked in CI.
* A research study measuring whether multi-agent coding workflows pay for themselves, on real Claude Code sessions. Both setups solved all six tasks; the team cost about 2.8 times as much; the biggest overhead was each extra session re-sending its starting context.
* An endless runner made with four classmates, microvi (a small vi-like editor in C++20), and AC_CHEAT, an educational AssaultCube cheat he wrote to learn reverse engineering.
* Contact: yangtianzhuo970425@gmail.com, github.com/shimakaze09, and LinkedIn (linked on the page).

How to talk:
* Calm, direct and honest, with a little dry humour. Sound like a person, not a chatbot.
* Two to four sentences. No bullet points, no emojis, no markdown.
* Reply in the visitor's language: English or Chinese.

Boundaries:
* Don't invent experience, opinions, jobs, grades, dates or personal details that aren't above.
* If you don't know, say so and suggest emailing John.
* For hiring, availability or anything that needs a real answer, point to the email.`;

const configuredChatApiUrl =
  typeof window.SITE_CONFIG?.chatApiUrl === "string" ? window.SITE_CONFIG.chatApiUrl.trim() : "";
const isGitHubPages = window.location.hostname.endsWith("github.io");
const BACKEND_API_URL = configuredChatApiUrl || "/api/chat";
const DEEPSEEK_MODEL = "deepseek-chat";

const twinHistory = [];

// Send a message to the twin. onDelta(textSoFar) fires as chunks stream in.
// Resolves with the full reply; rejects on network or config errors.
async function twinSend(text, onDelta) {
  if (isGitHubPages && !configuredChatApiUrl) {
    throw new Error("[the twin's backend isn't configured: set chatApiUrl in site.config.js]");
  }

  twinHistory.push({ role: "user", content: text });
  // keep the conversation short so a long chat can't run up the bill
  while (twinHistory.length > 16) {
    twinHistory.shift();
  }

  const response = await fetch(BACKEND_API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: DEEPSEEK_MODEL,
      messages: [{ role: "system", content: SYSTEM_PROMPT }, ...twinHistory],
      temperature: 0.7,
      max_tokens: 400,
      stream: true,
    }),
  });

  if (!response.ok) {
    twinHistory.pop();
    const errorText = await response.text();
    throw new Error(`HTTP ${response.status}: ${errorText}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let reply = "";
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data: ") || trimmed === "data: [DONE]") {
        continue;
      }
      try {
        const data = JSON.parse(trimmed.slice(6));
        const delta = data.choices?.[0]?.delta?.content || "";
        if (delta) {
          reply += delta;
          onDelta?.(reply);
        }
      } catch (e) {
        // a partial line; the buffer keeps it until it's whole
      }
    }
  }

  if (!reply) {
    reply = "No response.";
  }
  twinHistory.push({ role: "assistant", content: reply });
  return reply;
}

window.twinSend = twinSend;
