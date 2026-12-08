import type { MetadataRoute } from "next";

// Lets phones add FKDM to the home screen; on iPhone that is also what enables push.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FKDM DKI Jakarta",
    short_name: "FKDM Jakarta",
    description: "Pelaporan kewaspadaan dini masyarakat DKI Jakarta",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#0b1736",
    theme_color: "#0b1736",
    icons: [{ src: "/logo-fkdm-dki.png", sizes: "284x335", type: "image/png" }],
  };
}
