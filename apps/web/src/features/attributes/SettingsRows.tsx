import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';

/** Một thẻ trong trang Thiết lập. `end` là trạng thái hoặc nút ở góc phải đầu thẻ. */
export function SettingsCard({ id, title, titleId, note, end, children }: {
  title: string; titleId: string; id?: string; note?: ReactNode; end?: ReactNode; children?: ReactNode;
}) {
  return <section {...(id ? { id, tabIndex: -1 } : {})} aria-labelledby={titleId}>
    <div className="settings-card-head"><div><h2 id={titleId}>{title}</h2>{note && <p>{note}</p>}</div>{end}</div>
    {children}
  </section>;
}

/** Một thiết lập: tên và mô tả bên trái, giá trị hoặc nút bên phải. Có `to` thì bấm cả dòng; có `field` thì tên là nhãn của ô nhập đó. */
export function SettingsRow({ name, note, to, field, children }: {
  name: string; note?: ReactNode; to?: string; field?: string; children?: ReactNode;
}) {
  return <div className="settings-row" data-link={to ? '' : undefined}>
    <div><strong>{to ? <Link to={to}>{name}</Link> : field ? <label htmlFor={field}>{name}</label> : name}</strong>{note && <p>{note}</p>}</div>
    {(children || to) && <div className="settings-row-value">{children && <div>{children}</div>}{to && <ListToolbarIcon name="chevronRight" />}</div>}
  </div>;
}

type Section = { id: string; name: string };

/** Mục lục bên phải, tự đổi theo vị trí cuộn. `sections` phải là hằng khai báo ngoài component. `hint` là gợi ý đặt phía trên, màn hẹp vẫn hiện. */
export function SettingsToc({ sections, hint }: { sections: readonly Section[]; hint?: ReactNode }) {
  const [active, setActive] = useState(sections[0]?.id);
  useEffect(() => {
    const update = () => {
      let current = sections[0]?.id;
      for (const section of sections) if ((document.getElementById(section.id)?.getBoundingClientRect().top ?? Infinity) <= 120) current = section.id;
      if (window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) current = sections.at(-1)?.id;
      setActive(current);
    };
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [sections]);
  return <aside data-hint={hint ? '' : undefined}>
    {hint && <div className="settings-hint"><strong><ListToolbarIcon name="bulb" /> Gợi ý</strong>{hint}</div>}
    <nav className="settings-toc" aria-label="Mục lục">{sections.map(section =>
    <a key={section.id} href={'#' + section.id} aria-current={active === section.id ? 'location' : undefined}>{section.name}</a>)}</nav></aside>;
}
