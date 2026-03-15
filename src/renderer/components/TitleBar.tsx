import axiomLogo from '../../../Axiom.png';

const TitleBar = (): JSX.Element => {
  return (
    <header className="titlebar" data-tauri-drag-region>
      <div className="titlebar-brand">
        <img className="titlebar-logo" src={axiomLogo} alt="Axiom" />
      </div>
      <div className="titlebar-controls">
        <button type="button" className="titlebar-control" onClick={() => void window.axiomWindow.minimize()}>
          _
        </button>
        <button type="button" className="titlebar-control" onClick={() => void window.axiomWindow.maximize()}>
          □
        </button>
        <button type="button" className="titlebar-control close-button" onClick={() => void window.axiomWindow.close()}>
          ✕
        </button>
      </div>
    </header>
  );
};

export default TitleBar;
