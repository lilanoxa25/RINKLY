import { Link } from "react-router-dom";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui";
import { EmptyState } from "@/components/shared/empty-state";

export function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <EmptyState
        icon={<Compass />}
        title="Страница не найдена"
        description="Возможно, раздел был перемещён или ссылка устарела."
        action={
          <Button asChild>
            <Link to="/">Вернуться на Dashboard</Link>
          </Button>
        }
        className="w-full max-w-lg border-solid bg-card"
      />
    </div>
  );
}
