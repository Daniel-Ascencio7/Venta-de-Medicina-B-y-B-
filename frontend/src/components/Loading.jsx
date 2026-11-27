import PropTypes from 'prop-types';
import '../styles/Loading.css';

export default function Loading({ fullScreen = false, message = 'Cargando...' }) {
  return (
    <div className={`loading-wrap ${fullScreen ? 'loading-fullscreen' : ''}`}>
      <div className="loading-spinner" />
      <p className="loading-msg">{message}</p>
    </div>
  );
}

Loading.propTypes = { fullScreen: PropTypes.bool, message: PropTypes.string };
