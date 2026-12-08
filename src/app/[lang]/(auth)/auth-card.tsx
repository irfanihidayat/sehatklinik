import Link from "@/components/i18n/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function AuthCard({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  footer?: { text: string; href: string; label: string };
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {children}
        {footer ? (
          <p className="text-center text-sm text-muted">
            {footer.text}{" "}
            <Link href={footer.href} className="font-medium text-primary hover:underline">{footer.label}</Link>
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
