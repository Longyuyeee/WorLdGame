import { fireEvent, screen, within } from '@testing-library/react';

export function selectListTask(name: string) {
  const select = screen.getByRole('combobox', { name: '列表编辑任务' });
  const option = within(select).getByRole<HTMLOptionElement>('option', { name });
  fireEvent.change(select, { target: { value: option.value } });
}
