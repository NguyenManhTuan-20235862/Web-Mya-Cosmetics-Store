import {SettingsSidebar} from '../attributes/SettingsSidebar.js';
import {SettingsToc} from '../attributes/SettingsRows.js';
import {StaffSecurityPolicy} from '../users/StaffSecurity.js';
import {PeriodLockSettings} from './PeriodLockSettings.js';
import {ExportSecuritySettings} from './ExportSecuritySettings.js';
export const securitySettingsPath='/settings/security';
const sections=[{id:'khoa-so',name:'Khóa sổ'},{id:'hai-lop',name:'Xác thực hai lớp'},{id:'xuat-file',name:'Xuất file'}] as const;
export function SecuritySettings(){
 return <div className="goods-settings-layout"><SettingsSidebar label="Thiết lập"/><article className="settings-cards"><h1 className="sr-only">Khóa sổ và bảo mật</h1>
  <PeriodLockSettings/>
  <StaffSecurityPolicy/>
  <ExportSecuritySettings/>
 </article><SettingsToc sections={sections}/></div>;
}
