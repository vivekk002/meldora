import Image from "next/image";

type BrandLogoProps = {
  size?: "compact" | "default" | "large";
  markOnly?: boolean;
  priority?: boolean;
  className?: string;
};

const sizeClasses = {
  compact: "h-8",
  default: "h-10",
  large: "h-16",
};

export function BrandLogo({
  size = "default",
  markOnly = false,
  priority = false,
  className = "",
}: BrandLogoProps) {
  const src = markOnly ? "/meldora-mark.svg" : "/meldora-logo.svg";
  const darkSrc = markOnly
    ? "/meldora-mark-dark.svg"
    : "/meldora-logo-dark.svg";
  const dimensions = markOnly
    ? { width: 96, height: 96 }
    : { width: 460, height: 112 };
  const imageClass = `w-auto ${markOnly ? "aspect-square" : ""} ${sizeClasses[size]} ${className}`;

  return (
    <>
      <Image
        src={src}
        alt={markOnly ? "" : "Meldora"}
        {...dimensions}
        priority={priority}
        unoptimized
        className={`${imageClass} dark:hidden`}
      />
      <Image
        src={darkSrc}
        alt={markOnly ? "" : "Meldora"}
        {...dimensions}
        priority={priority}
        unoptimized
        className={`${imageClass} hidden dark:block`}
      />
    </>
  );
}
