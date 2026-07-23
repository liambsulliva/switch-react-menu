import React from "react";
import { render } from "react-tela/render";
import { App } from "./App";
import {
  createWebGLTelaSurface,
  TelaPath2D,
} from "./rendering/webgl";

async function loadFonts() {
  const regularFontData =
    (await Switch.readFile("romfs:/fonts/SourceSansPro-Regular.otf")) || "";
  const regularFont = new FontFace("SourceSansPro-Regular", regularFontData);
  fonts.add(regularFont);

  const boldFontData =
    (await Switch.readFile("romfs:/fonts/SourceSansPro-Bold.otf")) || "";
  const boldFont = new FontFace("SourceSansPro-Bold", boldFontData);
  fonts.add(boldFont);
}

async function bootstrap() {
  await loadFonts();
  const surface = createWebGLTelaSurface(screen);
  const root = render(<App />, surface.canvas, {
    Path2D: TelaPath2D as unknown as NonNullable<
      Parameters<typeof render>[2]
    >["Path2D"],
  });
  surface.attach(root);
}

void bootstrap();
