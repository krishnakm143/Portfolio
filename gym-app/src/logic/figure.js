// Who shows the exercises: the person's own choice, or the one that fits the answer from the setup.
export const FIGURES = {man: "Male", woman: "Female"};
export const figureOf = ({settings, profile}) => Object.hasOwn(FIGURES, settings.figure ?? "") ? settings.figure : profile?.sex === "female" ? "woman" : "man";
