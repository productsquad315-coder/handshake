import { MessageRepository } from '@/repositories/MessageRepository';

export class MessageInvalidator {
  constructor(private messageRepo: MessageRepository) {}

  async invalidateIfStale(prospectId: string, currentPersonId: string | undefined, currentContactId: string | undefined): Promise<void> {
    const allMessages = await this.messageRepo.getMessages();
    const prospectMessages = allMessages.filter(m => m.prospectId === prospectId);

    let needsSave = false;

    for (const msg of prospectMessages) {
      if (msg.status === 'Sent' || msg.status === 'Rejected') continue; // Historical remain immutable

      if (msg.personId !== currentPersonId || msg.contactId !== currentContactId) {
        msg.status = 'Stale';
        needsSave = true;
      }
    }

    if (needsSave) {
      await this.messageRepo.saveMessages(prospectMessages);
    }
  }
}
