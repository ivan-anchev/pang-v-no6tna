import './touch-only.css';

/** Whether there is nothing here to play with but fingers, as on a phone. */
const isTouchOnly = (): boolean => !matchMedia('(any-pointer: fine)').matches && !navigator.getGamepads().some(Boolean);

/** Tells whoever comes with a phone what it takes, before it downloads what it can't use. He may still know better. */
export async function askForKeys(): Promise<void> {
  if (!isTouchOnly()) return;
  const [says, more, goOn] = [document.createElement('p'), document.createElement('p'), document.createElement('button')];
  [says.textContent, more.textContent, goOn.textContent] = ['This needs a keyboard or a gamepad', 'Open it on a computer with a good graphics card. It is a large download, too: over 200 MB.', 'I have one, go on'];
  const node = document.createElement('div');
  node.className = 'touch-only';
  node.setAttribute('role', 'alertdialog');
  node.append(says, more, goOn);
  document.body.append(node);
  await new Promise((done) => goOn.addEventListener('click', done, { once: true }));
  node.remove();
}
