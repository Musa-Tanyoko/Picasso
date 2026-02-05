// STEP 3: Pure-ish state update functions you can test

const CONFIG = {
    brushMin: 4,
    brushMax: 80,
  };
  
  function makeInitialState() {
    return {
      brushColor: [0, 0, 0],
      brushSize: 20,
    };
  }
  
  function setBrushColor(state, rgb) {
    // Return a NEW object so tests are easier + behavior is predictable.
    return { ...state, brushColor: rgb };
  }
  
  function changeBrushSize(state, delta) {
    const nextSize = clamp(state.brushSize + delta, CONFIG.brushMin, CONFIG.brushMax);
    return { ...state, brushSize: nextSize };
  }
  
  function runTests() {
    describe("brush state updates", () => {
      it("changes color", () => {
        const s1 = makeInitialState();
        const s2 = setBrushColor(s1, [255, 0, 0]);
        expect(s2.brushColor).toEqual([255, 0, 0]);
      });
  
      it("does not mutate original state", () => {
        const s1 = makeInitialState();
        setBrushColor(s1, [255, 0, 0]);
        expect(s1.brushColor).toEqual([0, 0, 0]);
      });
  
      it("increases brush size", () => {
        const s1 = makeInitialState();
        const s2 = changeBrushSize(s1, +5);
        expect(s2.brushSize).toBe(25);
      });
  
      it("clamps brush size to max", () => {
        const s1 = { brushColor: [0, 0, 0], brushSize: 79 };
        const s2 = changeBrushSize(s1, +999);
        expect(s2.brushSize).toBe(CONFIG.brushMax);
      });
    });
  }
  