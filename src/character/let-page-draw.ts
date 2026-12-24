/** Lets the page draw and hear its keys before the next long piece of work. */
export const letPageDraw = () => new Promise<void>((goOn) => setTimeout(goOn));
