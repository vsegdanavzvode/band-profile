import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { getSpecializations, updateProfile } from '../api';
import type { ProfileChanges, SpecializationOption, User } from '../types';

interface Props {
  user: User;
  onUpdated: (user: User) => void;
}

function fieldsFrom(user: User): ProfileChanges {
  return {
    first_name: user.profile.first_name ?? '',
    specialization: user.profile.specialization || 'other',
    bio: user.profile.bio ?? '',
    fee: user.profile.fee ?? '0.00'
  };
}

export default function ProfileView({ user, onUpdated }: Props) {
  const [editing, setEditing] = useState(false);
  const [fields, setFields] = useState<ProfileChanges>(() => fieldsFrom(user));
  const [options, setOptions] = useState<SpecializationOption[]>([]);
  const [optionsError, setOptionsError] = useState('');
  const [optionsAttempt, setOptionsAttempt] = useState(0);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    setOptionsError('');
    getSpecializations()
      .then((data) => { if (active) setOptions(data); })
      .catch(() => { if (active) setOptionsError('Не удалось загрузить специализации.'); });
    return () => { active = false; };
  }, [optionsAttempt]);

  function startEditing() {
    setFields(fieldsFrom(user));
    setError('');
    setSaved(false);
    setEditing(true);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const fee = Number(fields.fee.replace(',', '.'));
    if (!fields.fee.trim() || !Number.isFinite(fee) || fee < 0 || fee > 99_999_999.99) {
      setError('Введите гонорар от 0 до 99 999 999,99.');
      return;
    }
    setPending(true);
    try {
      const updated = await updateProfile({
        ...fields,
        first_name: fields.first_name.trim(),
        bio: fields.bio.trim(),
        fee: fee.toFixed(2)
      });
      onUpdated(updated);
      setSaved(true);
      setEditing(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось сохранить профиль.');
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="profile-card">
      <div className="section-heading">
        <h2>{editing ? 'Редактирование профиля' : 'Мой профиль'}</h2>
        {!editing && <button className="secondary-button" type="button" onClick={startEditing}>Редактировать</button>}
      </div>
      {saved && <p className="success-message" role="status">Изменения сохранены.</p>}
      {editing ? (
        <form onSubmit={submit}>
          <fieldset disabled={pending}>
            <label>
              Имя
              <input value={fields.first_name} maxLength={100} onChange={(event) => setFields({ ...fields, first_name: event.target.value })} autoComplete="given-name" />
            </label>
            <label>
              Специализация
              <select value={fields.specialization} disabled={options.length === 0} onChange={(event) => setFields({ ...fields, specialization: event.target.value as ProfileChanges['specialization'] })}>
                {options.length === 0 && <option value={fields.specialization}>{user.profile.specialization_display || 'Загрузка…'}</option>}
                {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>
            {optionsError && <div className="field-warning"><span>{optionsError}</span> <button type="button" onClick={() => setOptionsAttempt((value) => value + 1)}>Повторить</button></div>}
            <label>
              О себе
              <textarea value={fields.bio} rows={5} onChange={(event) => setFields({ ...fields, bio: event.target.value })} />
            </label>
            <label>
              Гонорар
              <input type="number" min="0" max="99999999.99" step="0.01" required value={fields.fee} onChange={(event) => setFields({ ...fields, fee: event.target.value })} />
            </label>
            <p className="form-error" role="alert">{error}</p>
            <div className="form-actions">
              <button className="primary-button" type="submit">{pending ? 'Сохранение…' : 'Сохранить'}</button>
              <button className="secondary-button" type="button" onClick={() => setEditing(false)}>Отмена</button>
            </div>
          </fieldset>
        </form>
      ) : (
        <dl className="profile-details">
          <div><dt>Логин</dt><dd>{user.username}</dd></div>
          <div><dt>Имя</dt><dd>{user.profile.first_name || 'Не указано'}</dd></div>
          <div><dt>Специализация</dt><dd>{user.profile.specialization_display || 'Не указана'}</dd></div>
          <div><dt>О себе</dt><dd className="bio">{user.profile.bio || 'Пока не заполнено'}</dd></div>
          <div><dt>Гонорар</dt><dd>{new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(Number(user.profile.fee || 0))}</dd></div>
        </dl>
      )}
    </section>
  );
}
