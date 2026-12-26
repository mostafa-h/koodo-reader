import { describe, expect, it } from "vitest";
import { getAIRequestParams, getDefaultAIRequestParams } from "./common";
import { skipThinking } from "./thinking";

describe("parameters for a model", () => {
  it("shows a provider's own ones as text", () => {
    expect(getDefaultAIRequestParams("ollama")).toBe('{\n  "think": false\n}');
    expect(getDefaultAIRequestParams("custom")).toBe("");
    expect(getDefaultAIRequestParams(undefined)).toBe("");
  });

  it("sends the provider's unless the user has typed some", () => {
    const typed = { customAIRequestParams: '{"top_p":1}' };
    expect(getAIRequestParams("openai", typed)).toEqual({
      reasoning_effort: "none",
    });
    expect(
      getAIRequestParams("openai", { ...typed, isCustomAIRequestParams: true })
    ).toEqual({ top_p: 1 });
  });

  it.each(["", "{", "[1]", "null", "5", '"a"'])(
    "sends nothing for %j",
    (customAIRequestParams) => {
      expect(
        getAIRequestParams("openai", {
          isCustomAIRequestParams: true,
          customAIRequestParams,
        })
      ).toEqual({});
    }
  );
});

describe("what a model thinks aloud", () => {
  const read = (...pieces: string[]) => {
    const thinking = skipThinking();
    return pieces.map(thinking.push).join("") + thinking.end();
  };

  it.each([
    [["Hel", "lo"], "Hello"],
    [["<think>hm</think>\n\nYes"], "Yes"],
    [["A <think>hm</think> B"], "A B"],
    [["<think>a</think>", "\n", " ", "Yes"], "Yes"],
    [["<think>a</think>b<think>c</think>"], "b<think>c</think>"],
    [["<think>never ends"], ""],
    [["2 <"], "2 <"],
    [["a <thi", "s> b"], "a <this> b"],
    [["<<thi", "nk>x</think>y"], "<y"],
  ])("%j is %j", (pieces, shown) => {
    expect(read(...pieces)).toBe(shown);
  });

  it("finds the tags wherever the pieces are cut", () => {
    const text = "Well <think>a < b </thin </think> \n so <think>.";
    for (let i = 0; i <= text.length; i++)
      for (let k = i; k <= text.length; k++)
        expect(read(text.slice(0, i), text.slice(i, k), text.slice(k))).toBe(
          "Well so <think>."
        );
  });
});
