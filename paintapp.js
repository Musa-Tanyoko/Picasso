const TEST_MODE = true; // <-- flip to false to run the paint app

// -------------------------
// CONFIG
// -------------------------
const CONFIG = {
  canvasW: 700,
  canvasH: 500,

  // This is the minimum UI bar height (enough room for buttons).
  // The actual protected height grows with brush radius.
  topBarBaseH: 60,

  brushMin: 4,
  brushMax: 80,
  brushStep: 4,

  buttonPadding: 12,
  buttonGap: 10,
  buttonW: 36,
  buttonH: 36,
};

// "Specs" are data: add/remove buttons by editing this list.
const BUTTON_SPECS = [
  { id: "black", type: "color", value: [0, 0, 0], label: "" },
  { id: "red", type: "color", value: [255, 0, 0], label: "" },
  { id: "blue", type: "color", value: [0, 128, 255], label: "" },
  { id: "eraser", type: "color", value: [255, 255, 255], label: "E" },

  { id: "smaller", type: "size", delta: -CONFIG.brushStep, label: "-" },
  { id: "bigger", type: "size", delta: +CONFIG.brushStep, label: "+" },
];

// -------------------------
// DIY TEST HARNESS
// -------------------------
let __t = {
  suiteStack: [],
  total: 0,
  passed: 0,
  failed: 0,
};

function describe(name, fn) {
  __t.suiteStack.push(name);
  try { fn(); } finally { __t.suiteStack.pop(); }
}

function it(name, fn) {
  const suite = __t.suiteStack.join(" > ");
  const fullName = suite ? `${suite} > ${name}` : name;
  __t.total++;

  try {
    fn();
    __t.passed++;
    console.log(`✅ ${fullName}`);
  } catch (err) {
    __t.failed++;
    console.error(`❌ ${fullName}\n   ${err.message}`);
  }
}

function expect(actual) {
  return {
    toBe(expected) {
      if (actual !== expected) throw new Error(`Expected ${expected} but got ${actual}`);
    },
    toEqual(expected) {
      const a = JSON.stringify(actual);
      const e = JSON.stringify(expected);
      if (a !== e) throw new Error(`Expected ${e} but got ${a}`);
    }
  };
}

function testSummary() {
  console.log(`\n🧪 Tests: ${__t.total} | ✅ ${__t.passed} | ❌ ${__t.failed}\n`);
}

// -------------------------
// STATE (data only)
// -------------------------
let state = null;
let buttons = null;

function makeInitialState() {
  return {
    brushColor: ["black"],
    brushSize: 20,

    // dragMode helps prevent "clicked UI then dragged into canvas paints" behavior.
    // - "ui" = mouse press started on UI
    // - "paint" = mouse press started on canvas
    // - "none" = started in protected area but not on a button
    dragMode: "none",
  };
}

// -------------------------
// PURE-ish LOGIC FUNCTIONS (testable)
// -------------------------
function clamp(n, min, max) {
  if (n < min) return min;
  if (n > max) return max;
  return n;
}

function setBrushColor(s, rgb) {
  return { ...s, brushColor: rgb };
}

function changeBrushSize(s, delta) {
  const next = clamp(s.brushSize + delta, CONFIG.brushMin, CONFIG.brushMax);
  return { ...s, brushSize: next };
}

// Protected height grows with brush radius, because mouse points at the CENTER of the stamp.
function getProtectedHeight(baseH, brushSize) {
  return baseH + brushSize / 2;
}

function isPaintAllowed(mouseY, baseH, brushSize) {
  return mouseY >= getProtectedHeight(baseH, brushSize);
}

function makeButtonLayout() {
  return {
    padding: CONFIG.buttonPadding,
    y: CONFIG.buttonPadding,
    buttonW: CONFIG.buttonW,
    buttonH: CONFIG.buttonH,
    gap: CONFIG.buttonGap,
  };
}

function buildButtons(specs, layout) {
  let x = layout.padding;
  const buttons = [];

  for (const spec of specs) {
    buttons.push({
      ...spec,
      x,
      y: layout.y,
      w: layout.buttonW,
      h: layout.buttonH,
    });
    x += layout.buttonW + layout.gap;
  }
  return buttons;
}

function pointInRect(px, py, rect) {
  return (
    px >= rect.x && px <= rect.x + rect.w &&
    py >= rect.y && py <= rect.y + rect.h
  );
}

function buttonAtPoint(buttons, px, py) {
  for (const b of buttons) {
    if (pointInRect(px, py, b)) return b;
  }
  return null;
}

function applyButton(s, button) {
  if (button.type === "color") return setBrushColor(s, button.value);
  if (button.type === "size") return changeBrushSize(s, button.delta);
  return s;
}

function handleMousePressed(s, buttons, x, y) {
  const hit = buttonAtPoint(buttons, x, y);
  if (hit) {
    const next = applyButton(s, hit);
    return { ...next, dragMode: "ui" };
  }

  if (isPaintAllowed(y, CONFIG.topBarBaseH, s.brushSize)) {
    return { ...s, dragMode: "paint" };
  }

  return { ...s, dragMode: "none" };
}

// -------------------------
// TESTS
// -------------------------
function runTests() {
  describe("clamp", () => {
    it("keeps value in range", () => {
      expect(clamp(5, 1, 10)).toBe(5);
    });
    it("bumps up to min", () => {
      expect(clamp(-3, 1, 10)).toBe(1);
    });
    it("brings down to max", () => {
      expect(clamp(999, 1, 10)).toBe(10);
    });
  });

  describe("brush updates", () => {
    it("sets brush color", () => {
      const s1 = makeInitialState();
      const s2 = setBrushColor(s1, [255, 0, 0]);
      expect(s2.brushColor).toEqual([255, 0, 0]);
    });

    it("changes brush size with clamp", () => {
      const s1 = { brushColor: [0, 0, 0], brushSize: 79, dragMode: "none" };
      const s2 = changeBrushSize(s1, +999);
      expect(s2.brushSize).toBe(CONFIG.brushMax);
    });
  });

  describe("protected area", () => {
    it("blocks above boundary", () => {
      // base 60, size 20 => radius 10 => boundary 70
      expect(isPaintAllowed(69, 60, 20)).toBe(false);
    });
    it("allows at boundary", () => {
      expect(isPaintAllowed(70, 60, 20)).toBe(true);
    });
  });

  describe("buttons layout + hit testing", () => {
    const layout = { padding: 10, y: 10, buttonW: 30, buttonH: 30, gap: 5 };
    const specs = [
      { id: "a", type: "color", value: [0, 0, 0] },
      { id: "b", type: "size", delta: +4 },
    ];
    const btns = buildButtons(specs, layout);

    it("creates one button per spec", () => {
      expect(btns.length).toBe(2);
    });

    it("spaces buttons horizontally", () => {
      expect(btns[0].x).toBe(10);
      expect(btns[1].x).toBe(10 + 30 + 5);
    });

    it("buttonAtPoint returns the clicked button", () => {
      expect(buttonAtPoint(btns, 12, 12).id).toBe("a");
      expect(buttonAtPoint(btns, 999, 999)).toBe(null);
    });
  });

  describe("click handling", () => {
    const layout = { padding: 10, y: 10, buttonW: 30, buttonH: 30, gap: 5 };
    const specs = [
      { id: "red", type: "color", value: [255, 0, 0] },
      { id: "bigger", type: "size", delta: +10 },
    ];
    const btns = buildButtons(specs, layout);

    it("clicking a UI button sets dragMode ui and updates state", () => {
      const s1 = makeInitialState();
      const s2 = handleMousePressed(s1, btns, 12, 12);
      expect(s2.dragMode).toBe("ui");
      expect(s2.brushColor).toEqual([255, 0, 0]);
    });

    it("clicking canvas below boundary sets dragMode paint", () => {
      const s1 = makeInitialState();
      const y = getProtectedHeight(CONFIG.topBarBaseH, s1.brushSize) + 1;
      const s2 = handleMousePressed(s1, btns, 300, y);
      expect(s2.dragMode).toBe("paint");
    });
  });
}

// -------------------------
// p5 IMPERATIVE SHELL (not tested here)
// -------------------------
function setup() {
  if (TEST_MODE) {
    noCanvas();
    runTests();
    testSummary();
    noLoop();
    return;
  }

  createCanvas(CONFIG.canvasW, CONFIG.canvasH);
  background(255);

  state = makeInitialState();
  buttons = buildButtons(BUTTON_SPECS, makeButtonLayout());

  textAlign(CENTER, CENTER);
  textSize(12);
}

function draw() {
  if (TEST_MODE) return;

  // Top bar height grows with brush size (protected area adjusts!)
  const topH = getProtectedHeight(CONFIG.topBarBaseH, state.brushSize);

  // Draw top bar over whatever was painted there (acts like a shield).
  noStroke();
  fill(240);
  rect(0, 0, width, topH);

  // Draw buttons
  for (const b of buttons) drawButton(b, state);

  // Optional: draw the boundary line (debug clarity for students)
  stroke(200);
  line(0, topH, width, topH);
  noStroke();

  // Paint only if the press started on canvas (dragMode paint)
  if (mouseIsPressed && state.dragMode === "paint" && isPaintAllowed(mouseY, CONFIG.topBarBaseH, state.brushSize)) {
    noStroke();
    fill(state.brushColor[0], state.brushColor[1], state.brushColor[2]);
    ellipse(mouseX, mouseY, state.brushSize, state.brushSize);
  }
}

function mousePressed() {
  if (TEST_MODE) return;
  state = handleMousePressed(state, buttons, mouseX, mouseY);
}

function mouseReleased() {
  if (TEST_MODE) return;
  state = { ...state, dragMode: "none" };
}

function drawButton(b, s) {
  // Color buttons show a swatch; size buttons show + / -
  stroke(0);
  if (b.type === "color") {
    fill(b.value[0], b.value[1], b.value[2]);
    rect(b.x, b.y, b.w, b.h);

    // tiny indicator if selected
    const selected = JSON.stringify(b.value) === JSON.stringify(s.brushColor);
    if (selected) {
      noFill();
      strokeWeight(3);
      rect(b.x + 2, b.y + 2, b.w - 4, b.h - 4);
      strokeWeight(1);
    }
  } else {
    fill(255);
    rect(b.x, b.y, b.w, b.h);
    noStroke();
    fill(0);
    text(b.label, b.x + b.w / 2, b.y + b.h / 2);
  }
}


clamp(size, 4, 80)
