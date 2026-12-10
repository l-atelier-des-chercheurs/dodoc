import { describe, it, expect } from "vitest";
import ErrorBar from "../ErrorBar.vue";

const extract = (text) =>
  ErrorBar.methods.extractMediaReferences.call({}, text);

describe("ErrorBar extractMediaReferences", () => {
  it("keeps only the source when the tag has attributes", () => {
    const refs = extract(
      "(image: ../capture.png.meta.txt caption: Site ouebbe)"
    );
    expect(refs).toHaveLength(1);
    expect(refs[0].meta_src).toBe("../capture.png.meta.txt");
  });

  it("handles several attributes and quoted captions", () => {
    const refs = extract(
      '(image: ../photo.JPG.meta.txt width: 50% caption: "L\'inépuisette (vue)")'
    );
    expect(refs[0].meta_src).toBe("../photo.JPG.meta.txt");
  });

  it("still works without attributes", () => {
    const refs = extract("(video: ./clip.mp4.meta.txt)");
    expect(refs[0].meta_src).toBe("./clip.mp4.meta.txt");
  });
});
