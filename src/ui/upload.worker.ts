import { parseUpload } from "./model";
self.onmessage = async ({ data }: { data: File }) => {
  try {
    self.postMessage({ model: parseUpload(await data.text()) });
  } catch (e) {
    self.postMessage({
      error: e instanceof Error ? e.message : "Could not read file.",
    });
  }
};
