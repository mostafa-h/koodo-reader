/** Lets the user pick files; an empty list when they don't. */
export const pickFiles = (accept: string, multiple = false): Promise<File[]> =>
  new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.multiple = multiple;
    input.style.display = "none";
    const finish = () => {
      input.remove();
      resolve([...(input.files || [])]);
    };
    input.addEventListener("change", finish);
    input.addEventListener("cancel", finish);
    // In the page, so that it can't be cleaned up while the picker is open.
    document.body.append(input);
    input.click();
  });
