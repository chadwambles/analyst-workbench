// Drags files over the page and drops them, as from a folder on the computer. Playwright
// has no way to do that itself, so these are the events that a browser gives.
// files: [{ name, type, text }]. isFolder: the first one is a folder. types: other
// kinds that come with it. at: a locator, or the middle of the page without one.
export async function drag(
  page,
  files,
  { at, steps = ['dragenter', 'dragover', 'drop'], isFolder, types = [] } = {},
) {
  // Before the page has started, it takes nothing.
  await page.getByRole('heading').first().waitFor();
  const box = await at?.boundingBox();
  const { width, height } = page.viewportSize();
  // Not in the middle, where a box of the tool itself can be.
  const [x, y] = box
    ? [box.x + box.width / 2, box.y + box.height / 2]
    : [width - 12, height - 60];
  // Whether the browser would have left the page for the file. As in a browser, there
  // is no drop when the page says that it takes nothing.
  return page.evaluate(
    ([all, names, folder, others, left, top]) => {
      const dataTransfer = new DataTransfer();
      for (const { name, type = '', text = '' } of all) {
        dataTransfer.items.add(new File([text], name, { type }));
      }
      for (const type of others) dataTransfer.setData(type, 'https://a.test/');
      const { webkitGetAsEntry } = DataTransferItem.prototype;
      if (folder) {
        DataTransferItem.prototype.webkitGetAsEntry = () => ({
          isDirectory: true,
        });
      }
      const target = document.elementFromPoint(left, top) ?? document.body;
      // One made by a script forgets what the page sets.
      let effect = 'none';
      Object.defineProperty(dataTransfer, 'dropEffect', {
        get: () => effect,
        set: (next) => {
          effect = next;
        },
      });
      const leaves = names.map((name) => {
        const isRefused = name === 'drop' && effect === 'none';
        const goesOn = target.dispatchEvent(
          new DragEvent(isRefused ? 'dragleave' : name, {
            bubbles: true,
            cancelable: true,
            clientX: left,
            clientY: top,
            dataTransfer,
          }),
        );
        return isRefused ? false : goesOn;
      });
      DataTransferItem.prototype.webkitGetAsEntry = webkitGetAsEntry;
      return leaves.at(-1);
    },
    [files, steps, isFolder, types, x, y],
  );
}

export const layer = (page) => page.locator('[data-drop-layer]');
