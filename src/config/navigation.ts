export const sectionLabels = {
  studio: "作品",
  journal: "文章",
  about: "关于",
  now: "近况",
  topics: "主题",
} as const;

export const primaryNavigation = [
  { label: sectionLabels.studio, href: "/studio/" },
  { label: sectionLabels.journal, href: "/journal/" },
  { label: sectionLabels.about, href: "/about/" },
] as const;
