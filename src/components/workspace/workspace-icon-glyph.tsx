import {
  Atom,
  BookOpen,
  Brain,
  Briefcase,
  Calculator,
  Code2,
  FlaskConical,
  Globe,
  Music,
  Palette,
} from "lucide-react";
import type { WorkspaceIconKey } from "@/lib/workspace-types";

export function WorkspaceIconGlyph({
  icon,
  className = "h-4 w-4",
}: {
  icon?: WorkspaceIconKey;
  className?: string;
}) {
  switch (icon) {
    case "atom":
      return <Atom className={className} />;
    case "code":
      return <Code2 className={className} />;
    case "calculator":
      return <Calculator className={className} />;
    case "globe":
      return <Globe className={className} />;
    case "flask":
      return <FlaskConical className={className} />;
    case "brain":
      return <Brain className={className} />;
    case "palette":
      return <Palette className={className} />;
    case "briefcase":
      return <Briefcase className={className} />;
    case "music":
      return <Music className={className} />;
    case "book":
    default:
      return <BookOpen className={className} />;
  }
}
