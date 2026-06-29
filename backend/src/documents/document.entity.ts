import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('documents')
export class DocumentEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  userId: string;

  @Column()
  filename: string;

  @Column()
  s3Key: string;

  @Column({ type: 'bigint' })
  sizeBytes: number;

  @CreateDateColumn()
  createdAt: Date;
}
