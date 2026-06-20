import { useState } from 'react';
import { Card, Row, Col, Badge, Form, Button } from 'react-bootstrap';
import { useDispatch, useSelector } from 'react-redux';
import { FaUser, FaClock, FaBookmark, FaRegBookmark, FaPencilAlt } from 'react-icons/fa';
import { voteQuestion, updateQuestion } from '../../reducers/questionSlice';
import { toggleBookmark } from '../../reducers/bookmarkSlice';
import { formatDate } from '../../utils/timeFormat';
import VoteButtons from '../Shared/VoteButtons';
import './QuestionContent.css';

const QuestionContent = ({ question }) => {
  const dispatch = useDispatch();
  const userInfo = useSelector((state) => state.user.userInfo);
  const bookmarkedIds = useSelector((state) => state.bookmarks.bookmarkedIds);
  const isBookmarked = bookmarkedIds.includes(question?._id?.toString());

  const isAuthor = userInfo && question?.author?._id &&
    userInfo.userId === question.author._id.toString();

  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editTags, setEditTags] = useState('');
  const [editError, setEditError] = useState('');

  const handleEditOpen = () => {
    setEditTitle(question.title);
    setEditDescription(question.description);
    setEditTags(question.tags?.map((t) => t.name).join(', ') || '');
    setEditError('');
    setIsEditing(true);
  };

  const handleEditSave = async () => {
    if (!editTitle.trim()) { setEditError('Title cannot be empty.'); return; }
    if (!editDescription.trim()) { setEditError('Description cannot be empty.'); return; }
    try {
      await dispatch(updateQuestion({
        questionId: question._id,
        title: editTitle.trim(),
        description: editDescription.trim(),
        tags: editTags.trim(),
      })).unwrap();
      setIsEditing(false);
    } catch (err) {
      setEditError(err || 'Failed to save changes.');
    }
  };

  return (
    <>
      {/* Question Header */}
      <Card className="mb-4 qcontent-header-card">
        <Card.Body className="p-3 p-sm-4">
          <div className="d-flex align-items-start gap-2">
            <Card.Title as="h2" className="mb-3 qcontent-title flex-grow-1">
              {question.title}
              {question.isEdited && (
                <small className="text-muted fst-italic ms-2" style={{ fontSize: '0.6em' }}>(edited)</small>
              )}
            </Card.Title>
            {isAuthor && !isEditing && (
              <button className="btn btn-link p-0 text-muted" onClick={handleEditOpen} title="Edit question">
                <FaPencilAlt />
              </button>
            )}
          </div>
          <div className="d-flex flex-wrap gap-3 gap-sm-4 align-items-center qcontent-meta">
            <span className="d-flex align-items-center gap-2">
              <FaClock />
              Asked {formatDate(question.createdAt)}
            </span>
            {userInfo && (
              <button
                className="btn btn-link p-0 ms-auto text-decoration-none"
                onClick={() => dispatch(toggleBookmark({ questionId: question._id.toString(), question }))}
                title={isBookmarked ? 'Remove bookmark' : 'Bookmark this question'}
              >
                {isBookmarked
                  ? <FaBookmark className="text-warning" />
                  : <FaRegBookmark className="text-muted" />}
              </button>
            )}
          </div>
        </Card.Body>
      </Card>

      {/* Question Content */}
      <Card className="mb-4 qcontent-body-card">
        <Card.Body className="p-3 p-sm-4">
          <Row>
            {/* Voting Controls */}
            <Col xs="auto" className="d-flex flex-column align-items-center pe-3 pe-sm-4">
              <VoteButtons
                voteCount={question.voteCount}
                authorId={question.author?._id}
                onVote={(voteType) => dispatch(voteQuestion({ question, voteType }))}
                variant="outline-secondary"
                upClassName="mb-2 qcontent-vote-btn"
                downClassName="mt-2 qcontent-vote-btn"
                countClassName="qcontent-vote-count"
                upIconClassName="qcontent-icon-up"
                downIconClassName="qcontent-icon-down"
                itemType="question"
              />
            </Col>

            {/* Main Content */}
            <Col>
              {isEditing ? (
                <>
                  {editError && <p className="text-danger small">{editError}</p>}
                  <Form.Group className="mb-3">
                    <Form.Label>Title</Form.Label>
                    <Form.Control value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
                  </Form.Group>
                  <Form.Group className="mb-3">
                    <Form.Label>Description</Form.Label>
                    <Form.Control as="textarea" rows={5} value={editDescription} onChange={(e) => setEditDescription(e.target.value)} />
                  </Form.Group>
                  <Form.Group className="mb-3">
                    <Form.Label>Tags (comma-separated)</Form.Label>
                    <Form.Control value={editTags} onChange={(e) => setEditTags(e.target.value)} />
                  </Form.Group>
                  <div className="d-flex gap-2">
                    <Button size="sm" onClick={handleEditSave}>Save</Button>
                    <Button size="sm" variant="outline-secondary" onClick={() => setIsEditing(false)}>Cancel</Button>
                  </div>
                </>
              ) : (
                <>
                  <div className="mb-4 qcontent-description">{question.description}</div>
                  <div className="mb-4">
                    {question.tags?.map((tag) => (
                      <Badge key={tag._id} className="me-2 mb-2 qcontent-tag-badge">{tag.name}</Badge>
                    ))}
                  </div>
                  <div className="d-flex align-items-center gap-2 qcontent-author-row">
                    <FaUser className="qcontent-icon-sm" />
                    <span>Posted by </span>
                    <strong className="qcontent-author-name">{question.author?.name}</strong>
                  </div>
                </>
              )}
            </Col>
          </Row>
        </Card.Body>
      </Card>
    </>
  );
};

export default QuestionContent;
