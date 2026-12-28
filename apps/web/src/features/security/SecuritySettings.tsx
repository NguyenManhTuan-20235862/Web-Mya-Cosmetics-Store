import {SettingsSidebar} from '../attributes/SettingsSidebar.js';
import {StaffSecurityPolicy} from '../users/StaffSecurity.js';
import {PeriodLockSettings} from './PeriodLockSettings.js';
import {ExportSecuritySettings} from './ExportSecuritySettings.js';
export const securitySettingsPath='/settings/security';
export function SecuritySettings(){
 return <div className="goods-settings-layout"><SettingsSidebar label="Thiết lập"/><article>
  <header className="page-heading"><p>Thiết lập / Hệ thống</p><h1>Khóa sổ và bảo mật</h1></header>
  <PeriodLockSettings/>
  <StaffSecurityPolicy/>
  <ExportSecuritySettings/>
 </article></div>;
}
