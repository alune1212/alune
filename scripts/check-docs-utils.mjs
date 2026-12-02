export function createLineNumberLookup(source) {
  let lineCount = 1;
  for (let index = 0; index < source.length; index += 1) {
    if (source.charCodeAt(index) === 10) lineCount += 1;
  }

  const lineStarts = new Uint32Array(lineCount);
  let line = 1;
  lineStarts[0] = 0;
  for (let index = 0; index < source.length; index += 1) {
    if (source.charCodeAt(index) === 10) {
      lineStarts[line] = index + 1;
      line += 1;
    }
  }

  return (index) => {
    let lower = 0;
    let upper = lineStarts.length;

    while (lower + 1 < upper) {
      const middle = (lower + upper) >>> 1;
      if (lineStarts[middle] <= index) lower = middle;
      else upper = middle;
    }

    return lower + 1;
  };
}

export function markdownLinks(source) {
  const links = [];
  const lineNumberAt = createLineNumberLookup(source);
  const pattern = /!?\[[^\]]*\]\(([^)]+)\)/g;

  for (const match of source.matchAll(pattern)) {
    let target = match[1].trim();
    if (target.startsWith("<") && target.endsWith(">")) {
      target = target.slice(1, -1);
    } else {
      target = target.split(/\s+["']/u, 1)[0];
    }

    links.push({
      target,
      line: lineNumberAt(match.index ?? 0),
    });
  }

  const referencePattern =
    /^(?:[ \t]{0,3})\[[^\]]+\]:[ \t]*(?:<([^>]+)>|(\S+))/gmu;
  for (const match of source.matchAll(referencePattern)) {
    links.push({
      target: match[1] ?? match[2],
      line: lineNumberAt(match.index ?? 0),
    });
  }

  return links;
}

export function navigationErrors(readme, navigation) {
  if (navigation.length === 0) return ["主导航配置不能为空"];
  const declaration = readme.match(
    /^主导航(?:固定)?为[ \t]*(.+?)[。.]?[ \t]*$/mu,
  );
  const labels = navigation.map(({ label }) => label).join("、");
  const documentedLabels = declaration?.[1]
    .replaceAll("**", "")
    .split("、")
    .map((label) => label.trim())
    .join("、");
  const errors = [];
  if (documentedLabels !== labels)
    errors.push(`主导航声明应依次列出：${labels}`);
  for (const { href } of navigation) {
    if (!readme.includes(`\`${href}\``)) errors.push(`缺少主导航路径：${href}`);
  }
  return errors;
}
