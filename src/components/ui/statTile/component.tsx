import React from "react";
import Icon, { IconName } from "../icon";
import "./statTile.css";

export interface StatTileProps {
  label: string;
  value: React.ReactNode;
  unit?: string;
  hint?: string;
  icon?: IconName;
}

const StatTile: React.FC<StatTileProps> = ({ label, value, unit, hint, icon }) => (
  <div className="ui-stat">
    <div className="ui-stat__label">
      {icon && <Icon name={icon} size={16} />}
      {label}
    </div>
    <div className="ui-stat__value">
      {value}
      {unit && <span className="ui-stat__unit">{unit}</span>}
    </div>
    {hint && <div className="ui-stat__hint">{hint}</div>}
  </div>
);

export default StatTile;
