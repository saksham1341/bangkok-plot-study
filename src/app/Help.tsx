import { Icon } from './Icon'
import { Pop } from './Trays'

export const Help = ({ map }: { map: boolean }) => (
  <Pop name="tool" label={<Icon name="help" />} title="Help">
    <h3>Looking around</h3>
    <dl className="keys">
      {map ? <><dt>Drag</dt><dd>Move the map</dd></> : <><dt>Drag</dt><dd>Turn the view</dd><dt>Right-click and drag</dt><dd>Move the view sideways</dd></>}
      <dt>Scroll or pinch</dt><dd>Zoom</dd>
    </dl>
    <h3>Keys</h3>
    <dl className="keys">
      <dt><kbd>Ctrl</kbd> <kbd>Z</kbd></dt><dd>Undo</dd><dt><kbd>Ctrl</kbd> <kbd>Y</kbd></dt><dd>Redo</dd><dt><kbd>Esc</kbd></dt><dd>Close what is open</dd><dt><kbd>Delete</kbd></dt><dd>Remove the picked corner</dd><dt>Arrows</dt><dd>Move the picked corner in 3D by 1 m, or 10 m with Shift</dd>
    </dl>
    <p className="note">Your study is saved in the page address. Bookmark it or copy the link to come back to it. Nothing you draw is sent to a server.</p>
    <p className="note">City buildings are plain blocks with approximate heights. Trees are only for looks.</p>
  </Pop>
)
