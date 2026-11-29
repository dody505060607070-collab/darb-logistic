import { createFileRoute } from "@tanstack/react-router";
import PetroScreen from "@/components/screens/PetroScreen";

export const Route = createFileRoute("/petro")({
  head: () => ({ meta: [{ title: "الوقود والصيانة (بترو) | Shata" }, { name: "description", content: "فواتير الوقود والصيانة والغسيل من بترو." }] }),
  component: PetroScreen,
});
