const COLORS = {
  ink: { r: 0.12, g: 0.12, b: 0.16 },
  muted: { r: 0.42, g: 0.42, b: 0.48 },
  border: { r: 0.86, g: 0.86, b: 0.9 },
  canvas: { r: 0.973, g: 0.973, b: 0.984 },
  white: { r: 1, g: 1, b: 1 },
  purple: { r: 0.365, g: 0.373, b: 0.937 },
  purpleWash: { r: 0.961, g: 0.961, b: 0.996 },
  green: { r: 0.09, g: 0.52, b: 0.36 },
  greenWash: { r: 0.91, g: 0.97, b: 0.94 }
};

const EXPERIMENT_PAGE_NAME = "AI-first / Experiment";

figma.showUI(__html__, { width: 420, height: 560 });

figma.ui.onmessage = async (message) => {
  if (message.type === "close") {
    figma.closePlugin();
    return;
  }
  if (message.type !== "render") return;

  try {
    if (message.mode === "all") {
      await renderSpec(message.spec);
      await renderIterations(message.iterations);
      await renderStoryboards(message.iterations);
      figma.notify("Complete AI-first notebook experiment rendered");
    } else if (message.mode === "storyboards") {
      await renderStoryboards(message.spec);
      figma.notify("Four AI-first notebook storyboards rendered");
    } else if (message.spec.iterations) {
      await renderIterations(message.spec);
      figma.notify("Four AI-first notebook iterations rendered");
    } else {
      await renderSpec(message.spec);
      figma.notify("AI-first notebook screen rendered");
    }
  } catch (error) {
    figma.notify(`Render failed: ${error.message}`, { error: true });
  }
};

async function renderSpec(spec) {
  const page = await getExperimentPage();
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  await figma.loadFontAsync({ family: "Inter", style: "Medium" });
  await figma.loadFontAsync({ family: "Inter", style: "Semi Bold" });

  const existing = page.findChildren(
    (node) => node.name === "AI-first / Exploration"
  );
  existing.forEach((node) => node.remove());

  const canvas = figma.createFrame();
  canvas.name = "AI-first / Exploration";
  canvas.resize(spec.canvas.width, spec.canvas.height);
  canvas.fills = [{ type: "SOLID", color: COLORS.canvas }];
  canvas.clipsContent = false;

  const sidebar = rect(canvas, 0, 0, spec.sidebar.width, spec.canvas.height, COLORS.white);
  sidebar.name = "Sidebar";
  line(canvas, spec.sidebar.width, 0, spec.sidebar.width, spec.canvas.height, COLORS.border);

  text(canvas, "AI / NOTEBOOK", 28, 32, 14, COLORS.purple, "Semi Bold");
  text(canvas, "Research workspace", 28, 58, 13, COLORS.muted, "Regular");

  spec.sidebar.items.forEach((label, index) => {
    const y = 132 + index * 48;
    if (index === 1) roundedRect(canvas, 16, y - 10, 212, 38, 8, COLORS.purpleWash);
    text(canvas, label, 36, y, 14, index === 1 ? COLORS.purple : COLORS.muted, index === 1 ? "Medium" : "Regular");
  });

  const left = spec.sidebar.width + 64;
  text(canvas, spec.header.eyebrow, left, 52, 12, COLORS.purple, "Semi Bold");
  text(canvas, spec.header.title, left, 82, 32, COLORS.ink, "Semi Bold");
  text(canvas, spec.header.subtitle, left, 132, 15, COLORS.muted, "Regular");

  card(canvas, left, 188, 1110, 176, COLORS.white);
  text(canvas, spec.prompt.label, left + 24, 214, 13, COLORS.muted, "Medium");
  roundedRect(canvas, left + 24, 244, 730, 52, 8, COLORS.canvas);
  text(canvas, spec.prompt.value, left + 40, 263, 15, COLORS.ink, "Regular");
  roundedRect(canvas, left + 778, 244, 300, 52, 8, COLORS.purple);
  text(canvas, spec.prompt.action, left + 838, 263, 14, COLORS.white, "Medium");
  text(canvas, `Explanation: ${spec.prompt.detail}`, left + 24, 326, 13, COLORS.muted, "Regular");

  card(canvas, left, 396, 1110, 290, COLORS.white);
  roundedRect(canvas, left + 24, 420, 164, 26, 13, COLORS.greenWash);
  text(canvas, spec.plan.status, left + 38, 428, 10, COLORS.green, "Semi Bold");
  text(canvas, spec.plan.title, left + 24, 468, 21, COLORS.ink, "Semi Bold");
  spec.plan.steps.forEach((step, index) => {
    roundedRect(canvas, left + 24, 510 + index * 32, 20, 20, 10, COLORS.purpleWash);
    text(canvas, `${index + 1}`, left + 31, 514 + index * 32, 11, COLORS.purple, "Semi Bold");
    text(canvas, step, left + 56, 514 + index * 32, 14, COLORS.ink, "Regular");
  });
  roundedRect(canvas, left + 828, 614, 122, 40, 8, COLORS.white, COLORS.border);
  text(canvas, spec.plan.actions[0], left + 849, 627, 13, COLORS.muted, "Medium");
  roundedRect(canvas, left + 966, 614, 112, 40, 8, COLORS.purple);
  text(canvas, spec.plan.actions[1], left + 978, 627, 12, COLORS.white, "Medium");

  text(canvas, spec.output.title, left, 740, 21, COLORS.ink, "Semi Bold");
  spec.output.cards.forEach((item, index) => {
    const x = left + index * 568;
    card(canvas, x, 780, 542, 160, COLORS.white);
    text(canvas, item.kind.toUpperCase(), x + 20, 804, 10, COLORS.purple, "Semi Bold");
    text(canvas, item.title, x + 20, 832, 16, COLORS.ink, "Medium");
    if (index === 0) {
      for (let bar = 0; bar < 5; bar++) {
        roundedRect(canvas, x + 22 + bar * 76, 900 - bar * 12, 48, 12 + bar * 12, 4, COLORS.purple);
      }
    } else {
      text(canvas, "Request · Plan · Assumptions · Result", x + 20, 888, 13, COLORS.muted, "Regular");
      text(canvas, "Implementation hidden by default", x + 20, 914, 13, COLORS.muted, "Regular");
    }
  });

  page.selection = [canvas];
  figma.viewport.scrollAndZoomIntoView([canvas]);
}

async function renderIterations(spec) {
  const page = await getExperimentPage();
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  await figma.loadFontAsync({ family: "Inter", style: "Medium" });
  await figma.loadFontAsync({ family: "Inter", style: "Semi Bold" });

  const existing = page.findChildren(
    (node) => node.name.indexOf("AI-first / Iteration") === 0
  );
  existing.forEach((node) => node.remove());

  const width = spec.frame.width;
  const height = spec.frame.height;
  const gap = spec.frame.gap || 80;
  const columns = spec.frame.columns || 2;
  const originX = 1600;
  const originY = 0;
  const frames = [];

  spec.iterations.forEach((item, index) => {
    const frame = figma.createFrame();
    frame.name = `AI-first / Iteration ${item.id} — ${item.name}`;
    frame.resize(width, height);
    frame.x = originX + (index % columns) * (width + gap);
    frame.y = originY + Math.floor(index / columns) * (height + gap);
    frame.fills = [{ type: "SOLID", color: COLORS.canvas }];
    frame.clipsContent = false;
    drawIteration(frame, item, index);
    frames.push(frame);
  });

  page.selection = frames;
  figma.viewport.scrollAndZoomIntoView(frames);
}

async function renderStoryboards(spec) {
  const page = await getExperimentPage();
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  await figma.loadFontAsync({ family: "Inter", style: "Medium" });
  await figma.loadFontAsync({ family: "Inter", style: "Semi Bold" });

  const existing = page.findChildren(
    (node) => node.name.indexOf("AI-first / Storyboard") === 0
  );
  existing.forEach((node) => node.remove());

  const frameWidth = spec.frame.width;
  const frameHeight = spec.frame.height;
  const frameGap = 24;
  const sectionGap = 100;
  const states = spec.experiment.storyboard_states;
  const sectionWidth = states.length * (frameWidth + frameGap) + 48;
  const sectionHeight = frameHeight + 92;
  const storyboardTop = 1240;
  const sections = [];

  for (let iterationIndex = 0; iterationIndex < spec.iterations.length; iterationIndex += 1) {
    const item = spec.iterations[iterationIndex];
    const section = figma.createSection();
    section.name = `AI-first / Storyboard ${item.id} — ${item.name}`;
    section.x = 0;
    section.y = storyboardTop + iterationIndex * (sectionHeight + sectionGap);
    section.resize(sectionWidth, sectionHeight);
    text(section, `STORYBOARD ${item.id}`, 24, 18, 10, COLORS.purple, "Semi Bold");
    text(section, item.name, 24, 38, 22, COLORS.ink, "Semi Bold");
    textBox(section, wrap(item.hypothesis, 100), 280, 38, sectionWidth - 310, 28, 10, COLORS.muted, "Regular");

    const frames = states.map((state, stateIndex) => {
      const frame = figma.createFrame();
      frame.name = `${state.id} · ${state.label}`;
      frame.resize(frameWidth, frameHeight);
      section.appendChild(frame);
      frame.x = 24 + stateIndex * (frameWidth + frameGap);
      frame.y = 76;
      frame.fills = [{ type: "SOLID", color: COLORS.canvas }];
      frame.clipsContent = false;
      drawStoryboardFrame(frame, item, state, stateIndex);
      return frame;
    });

    for (let index = 0; index < frames.length - 1; index += 1) {
      await frames[index].setReactionsAsync([
        {
          trigger: { type: "ON_CLICK" },
          actions: [
            {
              type: "NODE",
              destinationId: frames[index + 1].id,
              navigation: "NAVIGATE",
              transition: null
            }
          ]
        }
      ]);
    }
    sections.push(section);
  }

  page.selection = sections;
  figma.viewport.scrollAndZoomIntoView(sections);
}

async function getExperimentPage() {
  let page = figma.root.children.find(
    (node) => node.type === "PAGE" && node.name === EXPERIMENT_PAGE_NAME
  );

  if (page) {
    await page.loadAsync();
  } else {
    page = figma.createPage();
    page.name = EXPERIMENT_PAGE_NAME;
  }

  await figma.setCurrentPageAsync(page);
  return page;
}

function drawStoryboardFrame(frame, item, state, stateIndex) {
  text(frame, `STEP ${state.id}`, 24, 20, 10, COLORS.purple, "Semi Bold");
  text(frame, state.label, 24, 42, 23, COLORS.ink, "Semi Bold");
  textBox(frame, state.description, 24, 76, 637, 28, 11, COLORS.muted, "Regular");

  notebookChrome(frame, 24, 122, 637);
  notebookCell(frame, 24, 162, 390, 82, "NOTEBOOK", stateIndex === 0 ? "# Customer retention" : "# Customer retention\n\nretention analysis");

  if (stateIndex === 0) {
    card(frame, 24, 264, 390, 112, COLORS.white);
    text(frame, "READY", 42, 284, 9, COLORS.green, "Semi Bold");
    textBox(frame, "The notebook is ready for a question. Nothing runs until the user asks.", 42, 306, 330, 40, 12, COLORS.muted, "Regular");
    storyboardAIChip(frame, item.prompt, 430, 162);
  } else if (stateIndex === 1) {
    card(frame, 24, 264, 390, 112, COLORS.white);
    text(frame, "USER REQUEST", 42, 284, 9, COLORS.purple, "Semi Bold");
    textBox(frame, item.prompt, 42, 306, 330, 40, 12, COLORS.ink, "Medium");
    storyboardAIChip(frame, "I will make a plan before I act", 430, 162);
  } else if (stateIndex === 2) {
    card(frame, 24, 264, 390, 112, COLORS.white);
    text(frame, "PLAN", 42, 284, 9, COLORS.green, "Semi Bold");
    item.plan.forEach((step, index) => text(frame, `${index + 1}. ${step}`, 42, 305 + index * 20, 11, COLORS.ink, "Regular"));
    storyboardPlanPanel(frame, item);
  } else if (stateIndex === 3) {
    card(frame, 24, 264, 390, 112, COLORS.white);
    text(frame, "APPROVAL BOUNDARY", 42, 284, 9, COLORS.purple, "Semi Bold");
    textBox(frame, "Review assumptions and approve this plan to generate the result.", 42, 306, 230, 40, 12, COLORS.ink, "Regular");
    roundedRect(frame, 294, 318, 96, 32, 7, COLORS.purple);
    text(frame, "APPROVE", 316, 329, 10, COLORS.white, "Semi Bold");
    storyboardAIChip(frame, "Waiting for your decision", 430, 162);
  } else {
    card(frame, 24, 264, 390, 112, COLORS.white);
    text(frame, "RESULT", 42, 284, 9, COLORS.green, "Semi Bold");
    textBox(frame, "Retention patterns rendered with assumptions and uncertainty attached.", 42, 306, 230, 40, 12, COLORS.ink, "Medium");
    miniBars(frame, 310, 300, COLORS.purple);
    storyboardTracePanel(frame);
  }

  roundedRect(frame, 24, 402, 637, 40, 8, COLORS.purpleWash, COLORS.border);
  textBox(frame, `${item.name} · ${state.label}`, 42, 414, 360, 18, 11, COLORS.purple, "Medium");
  text(frame, stateIndex === 4 ? "DOCUMENTED" : "NEXT →", 560, 415, 9, COLORS.purple, "Semi Bold");
}

function storyboardAIChip(frame, value, x, y) {
  roundedRect(frame, x, y, 231, 214, 12, COLORS.white, COLORS.border);
  text(frame, "AI COMPANION", x + 18, y + 20, 9, COLORS.purple, "Semi Bold");
  textBox(frame, value, x + 18, y + 48, 195, 50, 12, COLORS.ink, "Medium");
  roundedRect(frame, x + 18, y + 150, 195, 34, 7, COLORS.purple);
  text(frame, "OPEN PLAN", x + 83, y + 161, 10, COLORS.white, "Semi Bold");
}

function storyboardPlanPanel(frame, item) {
  roundedRect(frame, 430, 264, 231, 112, 12, COLORS.white, COLORS.border);
  text(frame, "PROPOSED PLAN", 448, 284, 9, COLORS.green, "Semi Bold");
  item.plan.forEach((step, index) => text(frame, `${index + 1}. ${step}`, 448, 306 + index * 19, 10, COLORS.ink, "Regular"));
}

function storyboardTracePanel(frame) {
  roundedRect(frame, 430, 264, 231, 112, 12, COLORS.white, COLORS.border);
  text(frame, "DECISION TRACE", 448, 284, 9, COLORS.green, "Semi Bold");
  text(frame, "Request → Plan → Result", 448, 310, 11, COLORS.ink, "Medium");
  text(frame, "Implementation available on demand", 448, 336, 10, COLORS.muted, "Regular");
}

function drawIteration(frame, item, index) {
  text(frame, `ITERATION ${item.id}`, 24, 20, 10, COLORS.purple, "Semi Bold");
  text(frame, item.name, 24, 42, 25, COLORS.ink, "Semi Bold");
  textBox(frame, `Hypothesis: ${wrap(item.hypothesis, 88)}`, 24, 76, 637, 34, 11, COLORS.muted, "Regular");

  if (index === 0) drawInlineCompanion(frame, item);
  if (index === 1) drawSidecarCopilot(frame, item);
  if (index === 2) drawCommandBar(frame, item);
  if (index === 3) drawEvidenceTrace(frame, item);

  line(frame, 24, 452, 661, 452, COLORS.border);
  textBox(frame, `Tradeoff: ${wrap(item.tradeoff, 100)}`, 24, 462, 637, 22, 9, COLORS.muted, "Regular");
}

function drawInlineCompanion(frame, item) {
  notebookChrome(frame, 24, 122, 637);
  notebookCell(frame, 24, 162, 637, 54, "MARKDOWN", "# Customer retention");
  notebookCell(frame, 24, 226, 637, 62, "CODE", "retention.groupby(\"support_contacts\").mean()");
  card(frame, 24, 298, 637, 72, COLORS.white);
  text(frame, "OUTPUT", 40, 314, 9, COLORS.purple, "Semi Bold");
  text(frame, "Support contacts are the strongest visible relationship.", 40, 334, 12, COLORS.ink, "Medium");
  miniBars(frame, 490, 315, COLORS.purple);
  roundedRect(frame, 24, 386, 637, 42, 8, COLORS.purpleWash, COLORS.border);
  text(frame, item.prompt, 40, 400, 12, COLORS.purple, "Medium");
  roundedRect(frame, 536, 394, 109, 26, 6, COLORS.purple);
  text(frame, "PLAN FIRST", 554, 402, 9, COLORS.white, "Semi Bold");
}

function drawSidecarCopilot(frame, item) {
  notebookChrome(frame, 24, 122, 372);
  notebookCell(frame, 24, 162, 372, 58, "MARKDOWN", "# Customer retention");
  notebookCell(frame, 24, 230, 372, 72, "CODE", "df.groupby(\"retention\").describe()");
  card(frame, 24, 312, 372, 92, COLORS.white);
  text(frame, "OUTPUT", 40, 328, 9, COLORS.purple, "Semi Bold");
  textBox(frame, "A result appears here after approval.", 40, 348, 210, 32, 12, COLORS.muted, "Regular");
  miniBars(frame, 300, 330, COLORS.purple);

  roundedRect(frame, 412, 122, 249, 282, 12, COLORS.white, COLORS.border);
  text(frame, "AI COPILOT", 430, 142, 10, COLORS.purple, "Semi Bold");
  textBox(frame, "I can help plan the next notebook action.", 430, 166, 205, 34, 12, COLORS.ink, "Regular");
  text(frame, "PLAN", 430, 218, 9, COLORS.green, "Semi Bold");
  item.plan.forEach((step, index) => {
    roundedRect(frame, 430, 238 + index * 28, 16, 16, 8, COLORS.purpleWash);
    text(frame, `${index + 1}`, 435, 241 + index * 28, 9, COLORS.purple, "Semi Bold");
    text(frame, step, 456, 241 + index * 28, 11, COLORS.ink, "Regular");
  });
  roundedRect(frame, 430, 344, 205, 34, 7, COLORS.purple);
  text(frame, "Approve and run", 478, 355, 11, COLORS.white, "Medium");
}

function drawCommandBar(frame, item) {
  roundedRect(frame, 24, 122, 637, 54, 10, COLORS.purple);
  text(frame, "⌘", 42, 139, 18, COLORS.white, "Medium");
  text(frame, item.prompt, 76, 141, 13, COLORS.white, "Regular");
  roundedRect(frame, 570, 136, 73, 27, 6, COLORS.white);
  text(frame, "ASK AI", 589, 144, 9, COLORS.purple, "Semi Bold");

  card(frame, 24, 194, 390, 214, COLORS.white);
  text(frame, "NOTEBOOK OUTPUT", 42, 214, 9, COLORS.purple, "Semi Bold");
  text(frame, "Retention patterns", 42, 238, 16, COLORS.ink, "Semi Bold");
  textBox(frame, "A rendered artifact replaces the first code-writing step. The implementation remains available on demand.", 42, 266, 320, 48, 12, COLORS.muted, "Regular");
  miniBars(frame, 70, 350, COLORS.purple);

  card(frame, 432, 194, 229, 214, COLORS.white);
  text(frame, "PLAN", 450, 214, 9, COLORS.green, "Semi Bold");
  item.plan.forEach((step, index) => {
    text(frame, `${index + 1}`, 450, 244 + index * 28, 11, COLORS.purple, "Semi Bold");
    textBox(frame, step, 470, 242 + index * 28, 165, 22, 11, COLORS.ink, "Regular");
  });
  roundedRect(frame, 450, 350, 193, 34, 7, COLORS.white, COLORS.purple);
  text(frame, "Show implementation", 490, 361, 10, COLORS.purple, "Medium");
}

function drawEvidenceTrace(frame, item) {
  card(frame, 24, 122, 382, 282, COLORS.white);
  text(frame, "EXPLORATION RESULT", 42, 142, 9, COLORS.purple, "Semi Bold");
  text(frame, "Which factors relate to retention?", 42, 168, 15, COLORS.ink, "Semi Bold");
  textBox(frame, "The notebook found a relationship worth inspecting. Evidence and uncertainty stay attached to the result.", 42, 198, 320, 48, 12, COLORS.muted, "Regular");
  miniBars(frame, 62, 290, COLORS.purple);
  roundedRect(frame, 42, 352, 332, 32, 7, COLORS.purpleWash);
  text(frame, "Open generated implementation", 116, 362, 10, COLORS.purple, "Medium");

  roundedRect(frame, 424, 122, 237, 282, 12, COLORS.white, COLORS.border);
  text(frame, "DECISION TRACE", 442, 142, 9, COLORS.green, "Semi Bold");
  const labels = ["Request", "Evidence", "Decision"];
  labels.forEach((label, index) => {
    const y = 186 + index * 58;
    if (index < labels.length - 1) line(frame, 451, y + 16, 451, y + 48, COLORS.border);
    roundedRect(frame, 442, y, 18, 18, 9, index === 2 ? COLORS.purple : COLORS.purpleWash);
    text(frame, `${index + 1}`, 448, y + 4, 9, index === 2 ? COLORS.white : COLORS.purple, "Semi Bold");
    text(frame, label, 474, y + 3, 11, COLORS.ink, "Medium");
    text(frame, index === 0 ? "Natural language" : index === 1 ? "Ranked comparison" : "Needs review", 474, y + 21, 9, COLORS.muted, "Regular");
  });
  roundedRect(frame, 442, 350, 201, 34, 7, COLORS.purple);
  text(frame, "Revise this decision", 490, 361, 10, COLORS.white, "Medium");
}

function notebookChrome(parent, x, y, width) {
  roundedRect(parent, x, y, width, 28, 6, COLORS.white, COLORS.border);
  roundedRect(parent, x + 12, y + 9, 8, 8, 4, COLORS.green);
  text(parent, "analysis.ipynb", x + 32, y + 8, 10, COLORS.ink, "Medium");
  text(parent, "Python 3 · Ready", x + width - 104, y + 8, 9, COLORS.muted, "Regular");
}

function notebookCell(parent, x, y, width, height, label, content) {
  card(parent, x, y, width, height, COLORS.white);
  text(parent, label, x + 16, y + 12, 8, COLORS.purple, "Semi Bold");
  textBox(parent, content, x + 90, y + 10, width - 108, height - 16, 11, COLORS.ink, "Regular");
}

function miniBars(parent, x, y, color) {
  [24, 42, 34, 56, 46].forEach((height, index) => {
    roundedRect(parent, x + index * 20, y + (60 - height), 12, height, 3, color);
  });
}

function rect(parent, x, y, width, height, color) {
  const node = figma.createRectangle();
  node.x = x;
  node.y = y;
  node.resize(width, height);
  node.fills = [{ type: "SOLID", color }];
  parent.appendChild(node);
  return node;
}

function roundedRect(parent, x, y, width, height, radius, fill, stroke) {
  const node = rect(parent, x, y, width, height, fill);
  node.cornerRadius = radius;
  if (stroke) node.strokes = [{ type: "SOLID", color: stroke }];
  return node;
}

function card(parent, x, y, width, height, fill) {
  const node = roundedRect(parent, x, y, width, height, 14, fill, COLORS.border);
  node.effects = [{ type: "DROP_SHADOW", color: { r: 0, g: 0, b: 0, a: 0.05 }, offset: { x: 0, y: 4 }, radius: 14, spread: 0, visible: true, blendMode: "NORMAL" }];
  return node;
}

function line(parent, x1, y1, x2, y2, color) {
  return rect(parent, x1, y1, Math.max(1, x2 - x1), Math.max(1, y2 - y1), color);
}

function text(parent, characters, x, y, fontSize, color, style) {
  const node = figma.createText();
  node.fontName = { family: "Inter", style };
  node.characters = characters;
  node.fontSize = fontSize;
  node.fills = [{ type: "SOLID", color }];
  node.x = x;
  node.y = y;
  parent.appendChild(node);
  return node;
}

function textBox(parent, characters, x, y, width, height, fontSize, color, style) {
  const node = text(parent, characters, x, y, fontSize, color, style);
  node.textAutoResize = "HEIGHT";
  node.resize(width, height);
  return node;
}

function wrap(value, maxCharacters) {
  const words = String(value).split(/\s+/);
  const lines = [];
  let line = "";
  words.forEach((word) => {
    if ((line + " " + word).trim().length > maxCharacters && line) {
      lines.push(line);
      line = word;
    } else {
      line = (line + " " + word).trim();
    }
  });
  if (line) lines.push(line);
  return lines.join("\n");
}
